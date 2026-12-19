
from datetime import datetime
import os
import textwrap
import serial
from flask import Flask, jsonify, request

app = Flask(__name__)

PORT = os.getenv("PRINTER_PORT", "COM4")
BAUD = int(os.getenv("PRINTER_BAUD", "9600"))
WIDTH = 32
PRINT_DOTS = 384

STORE_NAME = os.getenv("STORE_NAME", "CHATABS")
STORE_TAGLINE = os.getenv("STORE_TAGLINE", "")
STORE_ADDRESS = os.getenv(
    "STORE_ADDRESS",
    "Antique Compound, Brgy. Malinta, Los Banos, Laguna"
)
STORE_PHONE = os.getenv("STORE_PHONE", "")
STORE_TIN = os.getenv("STORE_TIN", "")
WEBSITE = os.getenv("STORE_WEBSITE", "")
REVIEW_URL = "https://www.facebook.com/cedrick.eusebio.35"

CASHIER_DEFAULT = "Cashier"
TERMINAL = os.getenv("TERMINAL", "01")

QR_MODE = "image"
QR_IMAGE_MODULE = 6
QR_SIZE = 8
QR_ERROR = 48

ALLOWED_ORIGINS = {
    origin.strip()
    for origin in os.getenv(
        "POS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
}

INIT = b"\x1b\x40"
LEFT = b"\x1b\x61\x00"
CENTER = b"\x1b\x61\x01"
BOLD_ON = b"\x1b\x45\x01"
BOLD_OFF = b"\x1b\x45\x00"
BIG_ON = b"\x1d\x21\x11"
BIG_OFF = b"\x1d\x21\x00"


@app.after_request
def add_cors_headers(response):
    origin = request.headers.get("Origin")

    if origin in ALLOWED_ORIGINS:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Headers"] = "Content-Type"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        response.headers["Vary"] = "Origin"

    return response


def safe_number(value, default=0):
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def money(value):
    return f"P {safe_number(value):,.2f}"


def write_text(ser, value):
    ser.write(str(value).encode("cp437", errors="replace"))


def write_wrapped(ser, value):
    lines = textwrap.wrap(
        str(value),
        width=WIDTH,
        break_long_words=True,
        break_on_hyphens=False
    )

    for text_line in lines or [""]:
        write_text(ser, text_line + "\n")


def write_pair(ser, label, value):
    right = str(value)
    available = max(1, WIDTH - len(right))

    lines = textwrap.wrap(
        str(label),
        width=available,
        break_long_words=True,
        break_on_hyphens=False
    )

    if not lines:
        lines = [""]

    for text_line in lines[:-1]:
        write_text(ser, text_line + "\n")

    write_text(ser, lines[-1].ljust(available) + right + "\n")


def print_qr(ser, data, size=QR_SIZE, ec=QR_ERROR):
    encoded = data.encode("utf-8")
    length = len(encoded) + 3

    ser.write(b"\x1d\x28\x6b\x04\x00\x31\x41\x32\x00")
    ser.write(b"\x1d\x28\x6b\x03\x00\x31\x43" + bytes([size]))
    ser.write(b"\x1d\x28\x6b\x03\x00\x31\x45" + bytes([ec]))

    ser.write(
        b"\x1d\x28\x6b"
        + bytes([length % 256, length // 256])
        + b"\x31\x50\x30"
        + encoded
    )

    ser.write(b"\x1d\x28\x6b\x03\x00\x31\x51\x30")


def print_qr_image(ser, data, module=QR_IMAGE_MODULE, border=4):
    import qrcode

    qr = qrcode.QRCode(
        error_correction=qrcode.constants.ERROR_CORRECT_L,
        box_size=1,
        border=border
    )

    qr.add_data(data)
    qr.make(fit=True)

    matrix = qr.get_matrix()
    matrix_size = len(matrix)

    module = max(1, min(module, PRINT_DOTS // matrix_size))

    image_size = matrix_size * module
    width_bytes = (image_size + 7) // 8

    output = bytearray()

    for row in matrix:
        bits = []

        for cell in row:
            bits.extend([1 if cell else 0] * module)

        bits.extend([0] * (width_bytes * 8 - len(bits)))

        line_bytes = bytearray()

        for index in range(0, len(bits), 8):
            byte_value = 0

            for bit in bits[index:index + 8]:
                byte_value = (byte_value << 1) | bit

            line_bytes.append(byte_value)

        output.extend(bytes(line_bytes) * module)

    ser.write(
        b"\x1d\x76\x30\x00"
        + bytes([
            width_bytes % 256,
            width_bytes // 256,
            image_size % 256,
            image_size // 256
        ])
        + bytes(output)
    )


def print_receipt(receipt):
    ser = serial.Serial(
        PORT,
        BAUD,
        bytesize=8,
        parity="N",
        stopbits=1,
        timeout=2
    )

    separator = "-" * WIDTH + "\n"
    now = datetime.now()

    items = receipt["items"]
    payments = receipt.get("payments") or []

    subtotal = safe_number(receipt.get("subtotal"))
    discount = safe_number(receipt.get("discount"))
    total = safe_number(receipt.get("total"))
    amount_paid = safe_number(receipt.get("amountPaid"))
    change = safe_number(receipt.get("change"))

    units = sum(int(item["quantity"]) for item in items)

    try:
        ser.write(INIT)

        ser.write(CENTER + BOLD_ON)
        write_text(ser, STORE_NAME + "\n")
        ser.write(BOLD_OFF)

        if STORE_TAGLINE:
            write_text(ser, STORE_TAGLINE + "\n")

        write_text(ser, STORE_ADDRESS + "\n")

        if STORE_PHONE:
            write_text(ser, STORE_PHONE + "\n")

        if STORE_TIN:
            write_text(ser, STORE_TIN + "\n")

        write_text(ser, separator)

        order_type = str(
            receipt.get("orderType") or "DINE IN"
        ).upper()

        ser.write(CENTER + BOLD_ON + BIG_ON)
        write_text(ser, order_type + "\n")
        ser.write(BIG_OFF + BOLD_OFF + LEFT)

        write_text(
            ser,
            f"Order No: {receipt.get('orderNumber') or '—'}\n"
        )

        write_text(
            ser,
            f"Date: {receipt.get('date') or now.strftime('%Y-%m-%d')}\n"
        )

        write_text(
            ser,
            f"Time: {receipt.get('time') or now.strftime('%I:%M %p')}\n"
        )

        write_text(
            ser,
            f"Cashier: {receipt.get('cashier') or CASHIER_DEFAULT}\n"
        )

        write_text(ser, f"Terminal: {TERMINAL}\n")

        if receipt.get("table"):
            write_wrapped(ser, f"Table: {receipt['table']}")

        write_text(ser, separator)
        write_text(ser, "ORDER ITEMS\n")
        write_text(ser, separator)

        for item in items:
            name = str(item["name"])
            quantity = int(item["quantity"])
            price = safe_number(item["price"])
            extras = item.get("extras") or []
            notes = str(item.get("notes") or "")

            extras_unit_total = sum(
                safe_number(extra.get("price"))
                for extra in extras
            )

            item_total = (price + extras_unit_total) * quantity

            write_wrapped(ser, f"{quantity} x {name}")

            write_pair(
                ser,
                "  Unit price",
                money(price)
            )

            for extra in extras:
                extra_name = str(extra.get("name") or "Extra")
                extra_price = safe_number(extra.get("price"))

                write_pair(
                    ser,
                    f"  + {extra_name} x {quantity}",
                    money(extra_price * quantity)
                )

            write_pair(
                ser,
                "  Item total",
                money(item_total)
            )

            if notes:
                write_wrapped(ser, f"  Note: {notes}")

            write_text(ser, "\n")

        write_text(ser, separator)
        write_text(ser, f"Total items: {units}\n")

        write_pair(ser, "Subtotal:", money(subtotal))

        if discount > 0:
            write_pair(ser, "Discount:", "-" + money(discount))

        ser.write(BOLD_ON)
        write_pair(ser, "TOTAL:", money(total))
        ser.write(BOLD_OFF)

        write_text(ser, separator)
        write_text(ser, "PAYMENT DETAILS\n")
        write_text(ser, separator)

        if payments:
            for payment in payments:
                label = str(payment.get("label") or "Payment")
                method = str(payment.get("method") or "Cash")
                amount = safe_number(payment.get("amount"))

                write_wrapped(ser, f"{label} - {method}")
                write_pair(ser, "  Amount:", money(amount))

                received = safe_number(
                    payment.get("amountReceived")
                )

                if method.lower() == "cash" and received > 0:
                    write_pair(
                        ser,
                        "  Received:",
                        money(received)
                    )

                reference = payment.get("reference")

                if reference:
                    write_wrapped(
                        ser,
                        f"  Reference: {reference}"
                    )
        else:
            write_wrapped(
                ser,
                f"Payment Method: {receipt.get('paymentMethod') or 'Cash'}"
            )

        payment_status = receipt.get("paymentStatus") or "Paid"

        write_pair(
            ser,
            "Payment Status:",
            payment_status
        )

        write_pair(
            ser,
            "Amount Paid:",
            money(amount_paid)
        )

        write_pair(
            ser,
            "Change:",
            money(change)
        )

        write_text(ser, separator)

        if REVIEW_URL:
            ser.write(CENTER + BOLD_ON)
            write_text(ser, "How did we do?\n")
            ser.write(BOLD_OFF)

            write_text(ser, "Scan to leave a review\n\n")

            try:
                if QR_MODE == "image":
                    print_qr_image(ser, REVIEW_URL)
                else:
                    print_qr(ser, REVIEW_URL)
            except ImportError:
                print_qr(ser, REVIEW_URL)

            write_text(ser, "\n\n")

        if WEBSITE:
            write_text(ser, WEBSITE + "\n")

        write_text(ser, separator)

        ser.write(CENTER + BOLD_ON)
        write_text(ser, "CUSTOMER RECEIPT\n")
        ser.write(BOLD_OFF)

        write_text(ser, "Thank you for dining with us!\n")
        write_text(ser, "Please come again.\n")

        ser.write(b"\n\n\n")
        ser.write(b"\x1b\x64\x05")
        ser.flush()

    finally:
        ser.close()


@app.route("/health", methods=["GET"])
def health():
    return jsonify(
        ok=True,
        service="Chatabs Printer Service"
    )


@app.route("/print", methods=["POST", "OPTIONS"])
def print_route():
    if request.method == "OPTIONS":
        return "", 204

    data = request.get_json(silent=True) or {}
    raw_items = data.get("items")

    if not isinstance(raw_items, list) or not raw_items:
        return jsonify(
            ok=False,
            error="No receipt items provided"
        ), 400

    items = []

    try:
        for raw_item in raw_items:
            if not isinstance(raw_item, dict):
                return jsonify(
                    ok=False,
                    error="Invalid receipt item"
                ), 400

            quantity = int(
                raw_item.get("quantity") or raw_item.get("qty") or 1
            )

            price = safe_number(raw_item.get("price"))

            if quantity <= 0 or price < 0:
                return jsonify(
                    ok=False,
                    error="Invalid item quantity or price"
                ), 400

            extras = []

            for raw_extra in raw_item.get("extras") or []:
                extras.append({
                    "name": str(raw_extra.get("name") or "Extra"),
                    "price": safe_number(raw_extra.get("price"))
                })

            items.append({
                "name": str(
                    raw_item.get("name") or "Unnamed item"
                ),
                "quantity": quantity,
                "price": price,
                "extras": extras,
                "notes": str(raw_item.get("notes") or "")
            })

        payments = []

        for raw_payment in data.get("payments") or []:
            payments.append({
                "label": str(raw_payment.get("label") or "Payment"),
                "method": str(raw_payment.get("method") or "Cash"),
                "amount": safe_number(raw_payment.get("amount")),
                "amountReceived": safe_number(
                    raw_payment.get("amountReceived")
                ),
                "reference": str(raw_payment.get("reference") or "")
            })

        receipt = {
            "orderNumber": data.get("orderNumber"),
            "orderType": data.get("orderType"),
            "table": data.get("table"),
            "date": data.get("date"),
            "time": data.get("time"),
            "cashier": data.get("cashier"),
            "items": items,
            "subtotal": safe_number(data.get("subtotal")),
            "discount": safe_number(data.get("discount")),
            "total": safe_number(data.get("total")),
            "amountPaid": safe_number(data.get("amountPaid")),
            "change": safe_number(data.get("change")),
            "paymentMethod": data.get("paymentMethod"),
            "paymentStatus": data.get("paymentStatus"),
            "payments": payments
        }

        print_receipt(receipt)

        return jsonify(
            ok=True,
            message="Receipt printed successfully",
            orderNumber=receipt["orderNumber"]
        )

    except serial.SerialException as error:
        return jsonify(
            ok=False,
            error=f"Printer connection error: {error}"
        ), 500

    except Exception as error:
        return jsonify(
            ok=False,
            error=str(error)
        ), 500


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5001,
        debug=False
    )
