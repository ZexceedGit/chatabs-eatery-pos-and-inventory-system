import { useMemo, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/MarketList.css";
import {
  Plus,
  Search,
  Package,
  AlertTriangle,
  AlertCircle,
  Trash2,
  X,
  FileSpreadsheet,
  ShoppingBasket,
  Check,
  ListFilter,
  Download,
  FileText,
  Printer,
} from "lucide-react";

const inventoryIngredients = [
  {
    id: 1,
    name: "Pork",
    category: "Meat",
    currentStock: "0.8",
    stockUnit: "kg",
    suggestedQuantity: "3",
    suggestedUnit: "kg",
    status: "Low Stock",
  },
  {
    id: 2,
    name: "Eggs",
    category: "Meat & Poultry",
    currentStock: "1",
    stockUnit: "tray",
    suggestedQuantity: "2",
    suggestedUnit: "trays",
    status: "Low Stock",
  },
  {
    id: 3,
    name: "Cooking Oil",
    category: "Pantry",
    currentStock: "0",
    stockUnit: "L",
    suggestedQuantity: "2",
    suggestedUnit: "L",
    status: "Out of Stock",
  },
  {
    id: 4,
    name: "Rice",
    category: "Pantry",
    currentStock: "3",
    stockUnit: "kg",
    suggestedQuantity: "10",
    suggestedUnit: "kg",
    status: "Low Stock",
  },
  {
    id: 5,
    name: "Burger Buns",
    category: "Bakery",
    currentStock: "0",
    stockUnit: "pcs",
    suggestedQuantity: "2",
    suggestedUnit: "packs",
    status: "Out of Stock",
  },
  {
    id: 6,
    name: "Cheese",
    category: "Dairy",
    currentStock: "0.5",
    stockUnit: "pack",
    suggestedQuantity: "2",
    suggestedUnit: "packs",
    status: "Low Stock",
  },
  {
    id: 7,
    name: "Iced Tea Mix",
    category: "Drinks",
    currentStock: "1",
    stockUnit: "pack",
    suggestedQuantity: "2",
    suggestedUnit: "packs",
    status: "Low Stock",
  },
  {
    id: 8,
    name: "Fried Itik",
    category: "Meat",
    currentStock: "0",
    stockUnit: "pcs",
    suggestedQuantity: "5",
    suggestedUnit: "pcs",
    status: "Out of Stock",
  },
  {
    id: 9,
    name: "Burger Patty",
    category: "Meat",
    currentStock: "12",
    stockUnit: "pcs",
    suggestedQuantity: "2",
    suggestedUnit: "packs",
    status: "In Stock",
  },
  {
    id: 10,
    name: "Hotdog",
    category: "Meat",
    currentStock: "4",
    stockUnit: "pcs",
    suggestedQuantity: "2",
    suggestedUnit: "packs",
    status: "In Stock",
  },
];

const unitOptions = [
  "pcs",
  "kg",
  "g",
  "L",
  "mL",
  "pack",
  "packs",
  "tray",
  "trays",
  "bottle",
  "box",
  "sack",
];

const emptyProductForm = {
  name: "",
  category: "Other",
  quantity: "1",
  unit: "pcs",
};

const exportColumns = [
  {
    id: "name",
    label: "Ingredient / Product",
    width: 30,
    required: true,
    getValue: (item) => item.name,
  },
  {
    id: "category",
    label: "Category",
    width: 21,
    getValue: (item) => item.category,
  },
  {
    id: "currentStock",
    label: "Current Stock",
    width: 18,
    getValue: (item) =>
      item.currentStock === "—"
        ? "—"
        : [item.currentStock, item.stockUnit].filter(Boolean).join(" "),
  },
  {
    id: "status",
    label: "Stock Status",
    width: 19,
    getValue: (item) => item.status,
  },
  {
    id: "quantity",
    label: "Quantity to Buy",
    width: 20,
    required: true,
    getValue: (item) => item.quantity,
  },
  {
    id: "unit",
    label: "Unit",
    width: 14,
    required: true,
    getValue: (item) => item.unit,
  },
];

const optionalExportColumns = exportColumns.filter(
  (column) => !column.required
);

const getSelectedExportColumns = (selectedColumnIds) => {
  return exportColumns.filter(
    (column) =>
      column.required || selectedColumnIds.includes(column.id)
  );
};

const getExportRows = (items, columns) => {
  return items.map((item) =>
    columns.map((column) => column.getValue(item))
  );
};

const getLocalDateStamp = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getLocalDateLabel = () => {
  return new Date().toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.style.display = "none";

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
};

const escapeCsvValue = (value) => {
  let text = String(value ?? "");

  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
};

const exportCsv = (items, filename, columns) => {
  const rows = [
    columns.map((column) => column.label),
    ...getExportRows(items, columns),
  ];

  const csvContent = [
    "\uFEFF",
    rows.map((row) => row.map(escapeCsvValue).join(",")).join("\r\n"),
  ].join("");

  const blob = new Blob([csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  downloadBlob(blob, filename);
};

const escapeXml = (value) => {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
};

const getExcelColumn = (number) => {
  let result = "";
  let value = number;

  while (value > 0) {
    const remainder = (value - 1) % 26;

    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }

  return result;
};

const createExcelCell = (reference, value, style = 0) => {
  return `<c r="${reference}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
};

const concatenateBytes = (arrays) => {
  const totalLength = arrays.reduce(
    (total, array) => total + array.length,
    0
  );

  const result = new Uint8Array(totalLength);
  let offset = 0;

  arrays.forEach((array) => {
    result.set(array, offset);
    offset += array.length;
  });

  return result;
};

const getCrc32 = (bytes) => {
  let crc = 0xffffffff;

  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i];

    for (let bit = 0; bit < 8; bit += 1) {
      crc =
        (crc >>> 1) ^
        (crc & 1 ? 0xedb88320 : 0);
    }
  }

  return (crc ^ 0xffffffff) >>> 0;
};

const createStoredZip = (files) => {
  const encoder = new TextEncoder();

  const localParts = [];
  const centralParts = [];

  let localOffset = 0;

  files.forEach((file) => {
    const filenameBytes = encoder.encode(file.name);
    const contentBytes = encoder.encode(file.content);
    const checksum = getCrc32(contentBytes);

    const localHeader = new Uint8Array(30);
    const localView = new DataView(localHeader.buffer);

    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0x0021, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, contentBytes.length, true);
    localView.setUint32(22, contentBytes.length, true);
    localView.setUint16(26, filenameBytes.length, true);
    localView.setUint16(28, 0, true);

    localParts.push(
      localHeader,
      filenameBytes,
      contentBytes
    );

    const centralHeader = new Uint8Array(46);
    const centralView = new DataView(centralHeader.buffer);

    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0x0021, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, contentBytes.length, true);
    centralView.setUint32(24, contentBytes.length, true);
    centralView.setUint16(28, filenameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, localOffset, true);

    centralParts.push(centralHeader, filenameBytes);

    localOffset +=
      localHeader.length +
      filenameBytes.length +
      contentBytes.length;
  });

  const centralDirectory = concatenateBytes(centralParts);
  const localData = concatenateBytes(localParts);

  const endRecord = new Uint8Array(22);
  const endView = new DataView(endRecord.buffer);

  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralDirectory.length, true);
  endView.setUint32(16, localData.length, true);
  endView.setUint16(20, 0, true);

  return new Blob(
    [localData, centralDirectory, endRecord],
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }
  );
};

const exportExcel = (items, filename, columns) => {
  const rows = [
    columns.map((column) => column.label),
    ...getExportRows(items, columns),
  ];

  const columnWidths = columns.map((column) => column.width);

  const sheetRows = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((value, columnIndex) => {
          const reference =
            `${getExcelColumn(columnIndex + 1)}${rowIndex + 1}`;

          return createExcelCell(
            reference,
            value,
            rowIndex === 0 ? 1 : 0
          );
        })
        .join("");

      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");

  const columnsXml = columnWidths
    .map(
      (width, index) =>
        `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`
    )
    .join("");

  const lastRow = rows.length;
  const lastColumn = getExcelColumn(columns.length);

  const worksheetXml = `
    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
      <dimension ref="A1:${lastColumn}${lastRow}"/>
      <sheetViews>
        <sheetView workbookViewId="0">
          <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
        </sheetView>
      </sheetViews>
      <sheetFormatPr defaultRowHeight="20"/>
      <cols>${columnsXml}</cols>
      <sheetData>${sheetRows}</sheetData>
      <autoFilter ref="A1:${lastColumn}${lastRow}"/>
      <pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>
    </worksheet>
  `;

  const workbookXml = `
    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
      xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <sheets>
        <sheet name="Market List" sheetId="1" r:id="rId1"/>
      </sheets>
    </workbook>
  `;

  const workbookRelationships = `
    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship
        Id="rId1"
        Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"
        Target="worksheets/sheet1.xml"/>
      <Relationship
        Id="rId2"
        Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"
        Target="styles.xml"/>
    </Relationships>
  `;

  const rootRelationships = `
    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship
        Id="rId1"
        Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"
        Target="xl/workbook.xml"/>
    </Relationships>
  `;

  const stylesXml = `
    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
      <numFmts count="0"/>
      <fonts count="2">
        <font>
          <sz val="11"/>
          <name val="Calibri"/>
        </font>
        <font>
          <b/>
          <sz val="11"/>
          <color rgb="FF1D1D1B"/>
          <name val="Calibri"/>
        </font>
      </fonts>
      <fills count="2">
        <fill>
          <patternFill patternType="none"/>
        </fill>
        <fill>
          <patternFill patternType="solid">
            <fgColor rgb="FFFFC107"/>
            <bgColor indexed="64"/>
          </patternFill>
        </fill>
      </fills>
      <borders count="1">
        <border>
          <left/>
          <right/>
          <top/>
          <bottom/>
          <diagonal/>
        </border>
      </borders>
      <cellStyleXfs count="1">
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
      </cellStyleXfs>
      <cellXfs count="2">
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
        <xf numFmtId="0" fontId="1" fillId="1" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
      </cellXfs>
      <cellStyles count="1">
        <cellStyle name="Normal" xfId="0" builtinId="0"/>
      </cellStyles>
    </styleSheet>
  `;

  const contentTypes = `
    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml"
        ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml"
        ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
      <Override PartName="/xl/styles.xml"
        ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
    </Types>
  `;

  const blob = createStoredZip([
    {
      name: "[Content_Types].xml",
      content: contentTypes,
    },
    {
      name: "_rels/.rels",
      content: rootRelationships,
    },
    {
      name: "xl/workbook.xml",
      content: workbookXml,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      content: workbookRelationships,
    },
    {
      name: "xl/styles.xml",
      content: stylesXml,
    },
    {
      name: "xl/worksheets/sheet1.xml",
      content: worksheetXml,
    },
  ]);

  downloadBlob(blob, filename);
};

const escapeHtml = (value) => {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

const openPrintWindow = (items, title, columns) => {
  const printWindow = window.open(
    "",
    "_blank",
    "width=1000,height=750"
  );

  if (!printWindow) {
    return false;
  }

  const rows = getExportRows(items, columns);

  const tableRows = rows
    .map(
      (row) => `
        <tr>
          ${row
            .map(
              (value) =>
                `<td>${escapeHtml(value)}</td>`
            )
            .join("")}
        </tr>
      `
    )
    .join("");

  const tableHeaders = columns
    .map(
      (column) =>
        `<th>${escapeHtml(column.label)}</th>`
    )
    .join("");

  const html = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
        <title>${escapeHtml(title)}</title>

        <style>
          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            padding: 32px;
            background: #fff;
            color: #1d1d1b;
            font-family: Arial, Helvetica, sans-serif;
          }

          .document-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 20px;
            margin-bottom: 26px;
            padding-bottom: 18px;
            border-bottom: 2px solid #ffc107;
          }

          h1 {
            margin: 0 0 7px;
            font-size: 26px;
          }

          .subtitle {
            margin: 0;
            color: #66655f;
            font-size: 13px;
          }

          .document-date {
            color: #66655f;
            font-size: 12px;
            text-align: right;
          }

          table {
            width: 100%;
            border-collapse: collapse;
          }

          thead {
            display: table-header-group;
          }

          th {
            padding: 11px 10px;
            border: 1px solid #deddd6;
            background: #fff3cd;
            color: #1d1d1b;
            font-size: 12px;
            text-align: left;
          }

          td {
            padding: 10px;
            border: 1px solid #e8e7e1;
            color: #34342f;
            font-size: 12px;
            overflow-wrap: anywhere;
          }

          tbody tr:nth-child(even) {
            background: #f7f7f4;
          }

          .document-footer {
            display: flex;
            justify-content: space-between;
            gap: 15px;
            margin-top: 20px;
            padding-top: 12px;
            border-top: 1px solid #e8e7e1;
            color: #77766f;
            font-size: 10px;
          }

          @page {
            size: landscape;
            margin: 12mm;
          }

          @media print {
            body {
              padding: 0;
            }

            .document-header,
            .document-footer {
              break-inside: avoid;
            }

            tr {
              break-inside: avoid;
            }
          }
        </style>
      </head>

      <body>
        <header class="document-header">
          <div>
            <h1>Market List</h1>
            <p class="subtitle">Ingredients and supplies to purchase</p>
          </div>

          <div class="document-date">
            <strong>CHATABS INVENTORY SYSTEM</strong>
            <p>${escapeHtml(getLocalDateLabel())}</p>
          </div>
        </header>

        <table>
          <thead>
            <tr>
              ${tableHeaders}
            </tr>
          </thead>

          <tbody>
            ${tableRows}
          </tbody>
        </table>

        <footer class="document-footer">
          <span>CHATABS INVENTORY SYSTEM</span>
          <span>${items.length} listed items</span>
        </footer>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();

  window.setTimeout(() => {
    if (!printWindow.closed) {
      printWindow.focus();
      printWindow.print();
    }
  }, 400);

  return true;
};

function MarketList() {
  const [marketItems, setMarketItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState("inventory");
  const [inventoryView, setInventoryView] = useState("Both");
  const [inventorySearch, setInventorySearch] = useState("");
  const [selectedInventoryIds, setSelectedInventoryIds] = useState([]);

  const [productForm, setProductForm] = useState(emptyProductForm);
  const [formError, setFormError] = useState("");

  const [exportFormat, setExportFormat] = useState("xlsx");
  const [exportFeedback, setExportFeedback] = useState("");
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [selectedExportColumns, setSelectedExportColumns] = useState([]);

  const selectedColumns = getSelectedExportColumns(
    selectedExportColumns
  );

  const allOptionalColumnsSelected =
    optionalExportColumns.every((column) =>
      selectedExportColumns.includes(column.id)
    );

  const hasDefaultColumnSelection =
    selectedExportColumns.length === 0;

  const filteredMarketItems = useMemo(() => {
    return marketItems.filter((item) => {
      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;

      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesStatus && matchesSearch;
    });
  }, [marketItems, statusFilter, searchQuery]);

  const availableRestockItems = useMemo(() => {
    return inventoryIngredients.filter((item) => {
      const alreadyAdded = marketItems.some(
        (marketItem) => marketItem.inventoryId === item.id
      );

      return (
        !alreadyAdded &&
        (item.status === "Low Stock" || item.status === "Out of Stock")
      );
    });
  }, [marketItems]);

  const availableInventory = useMemo(() => {
    return availableRestockItems.filter((item) => {
      const matchesView =
        inventoryView === "Both" || item.status === inventoryView;

      const matchesSearch =
        item.name.toLowerCase().includes(inventorySearch.toLowerCase()) ||
        item.category.toLowerCase().includes(inventorySearch.toLowerCase());

      return matchesView && matchesSearch;
    });
  }, [availableRestockItems, inventoryView, inventorySearch]);

  const lowStockCount = availableRestockItems.filter(
    (item) => item.status === "Low Stock"
  ).length;

  const outOfStockCount = availableRestockItems.filter(
    (item) => item.status === "Out of Stock"
  ).length;

  const allVisibleSelected =
    availableInventory.length > 0 &&
    availableInventory.every((item) =>
      selectedInventoryIds.includes(item.id)
    );

  const openModal = () => {
    setModalTab("inventory");
    setInventoryView("Both");
    setInventorySearch("");
    setSelectedInventoryIds([]);
    setProductForm(emptyProductForm);
    setFormError("");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setFormError("");
    setSelectedInventoryIds([]);
  };

  const toggleInventorySelection = (itemId) => {
    setSelectedInventoryIds((currentIds) =>
      currentIds.includes(itemId)
        ? currentIds.filter((id) => id !== itemId)
        : [...currentIds, itemId]
    );
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = availableInventory.map((item) => item.id);

    if (allVisibleSelected) {
      setSelectedInventoryIds((currentIds) =>
        currentIds.filter((id) => !visibleIds.includes(id))
      );
    } else {
      setSelectedInventoryIds((currentIds) => [
        ...new Set([...currentIds, ...visibleIds]),
      ]);
    }
  };

  const addSelectedInventory = () => {
    const selectedItems = inventoryIngredients.filter((item) =>
      selectedInventoryIds.includes(item.id)
    );

    const newItems = selectedItems.map((item) => ({
      id: `inventory-${item.id}`,
      inventoryId: item.id,
      name: item.name,
      category: item.category,
      currentStock: item.currentStock,
      stockUnit: item.stockUnit,
      status: item.status,
      quantity: item.suggestedQuantity,
      unit: item.suggestedUnit,
    }));

    setMarketItems((currentItems) => [...currentItems, ...newItems]);
    closeModal();
  };

  const handleProductFormChange = (event) => {
    const { name, value } = event.target;

    setProductForm((currentForm) => ({
      ...currentForm,
      [name]: value,
    }));
  };

  const addCustomProduct = (event) => {
    event.preventDefault();

    const name = productForm.name.trim();
    const quantity = Number(productForm.quantity);

    if (!name) {
      setFormError("Please enter an ingredient or product name.");
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setFormError("Please enter a quantity greater than zero.");
      return;
    }

    const duplicate = marketItems.some(
      (item) => item.name.toLowerCase() === name.toLowerCase()
    );

    if (duplicate) {
      setFormError("This product is already in your market list.");
      return;
    }

    setMarketItems((currentItems) => [
      ...currentItems,
      {
        id: `custom-${Date.now()}`,
        inventoryId: null,
        name,
        category: productForm.category,
        currentStock: "—",
        stockUnit: "",
        status: "Custom",
        quantity: String(quantity),
        unit: productForm.unit,
      },
    ]);

    closeModal();
  };

  const updateQuantity = (itemId, quantity) => {
    setMarketItems((currentItems) =>
      currentItems.map((item) =>
        item.id === itemId ? { ...item, quantity } : item
      )
    );
  };

  const updateUnit = (itemId, unit) => {
    setMarketItems((currentItems) =>
      currentItems.map((item) =>
        item.id === itemId ? { ...item, unit } : item
      )
    );
  };

  const removeItem = (itemId) => {
    setMarketItems((currentItems) =>
      currentItems.filter((item) => item.id !== itemId)
    );
  };

  const openExportModal = () => {
    if (marketItems.length === 0) return;

    setExportFeedback("");
    setIsExportModalOpen(true);
  };

  const closeExportModal = () => {
    setIsExportModalOpen(false);
    setExportFeedback("");
  };

  const toggleExportColumn = (columnId) => {
    const column = exportColumns.find(
      (item) => item.id === columnId
    );

    if (!column || column.required) {
      return;
    }

    setSelectedExportColumns((currentColumns) =>
      currentColumns.includes(columnId)
        ? currentColumns.filter((id) => id !== columnId)
        : [...currentColumns, columnId]
    );

    setExportFeedback("");
  };

  const selectAllExportColumns = () => {
    setSelectedExportColumns(
      optionalExportColumns.map((column) => column.id)
    );
    setExportFeedback("");
  };

  const resetExportColumns = () => {
    setSelectedExportColumns([]);
    setExportFeedback("");
  };

  const handleExport = () => {
    if (marketItems.length === 0) return;

    setExportFeedback("");

    const filename = `Market_List_${getLocalDateStamp()}`;
    const columnCount = selectedColumns.length;

    try {
      if (exportFormat === "xlsx") {
        exportExcel(
          marketItems,
          `${filename}.xlsx`,
          selectedColumns
        );

        setExportFeedback(
          `Your Excel workbook has been downloaded with ${columnCount} columns.`
        );
        setIsExportModalOpen(false);
        return;
      }

      if (exportFormat === "csv") {
        exportCsv(
          marketItems,
          `${filename}.csv`,
          selectedColumns
        );

        setExportFeedback(
          `Your CSV file has been downloaded with ${columnCount} columns.`
        );
        setIsExportModalOpen(false);
        return;
      }

      if (exportFormat === "pdf") {
        const opened = openPrintWindow(
          marketItems,
          `${filename}.pdf`,
          selectedColumns
        );

        if (opened) {
          setExportFeedback(
            "Choose 'Save as PDF' in the print window to save your PDF."
          );
          setIsExportModalOpen(false);
        } else {
          setExportFeedback(
            "The print window was blocked. Allow pop-ups and try again."
          );
        }

        return;
      }

      if (exportFormat === "print") {
        const opened = openPrintWindow(
          marketItems,
          `${filename}_Print`,
          selectedColumns
        );

        if (opened) {
          setExportFeedback(
            "Your print-friendly market list is ready."
          );
          setIsExportModalOpen(false);
        } else {
          setExportFeedback(
            "The print window was blocked. Allow pop-ups and try again."
          );
        }
      }
    } catch (error) {
      console.error("Market list export failed:", error);
      setExportFeedback(
        "Unable to export the market list. Please try again."
      );
    }
  };

  const exportButtonLabel = {
    xlsx: "Export Excel",
    csv: "Export CSV",
    pdf: "Save as PDF",
    print: "Print List",
  }[exportFormat];

  const exportButtonIcon = {
    xlsx: <FileSpreadsheet size={17} />,
    csv: <FileText size={17} />,
    pdf: <Download size={17} />,
    print: <Printer size={17} />,
  }[exportFormat];

  return (
    <div className="market-list-page">
      <InventoryBar activePage="Market List" />

      <main className="market-list-main">
        <div className="market-list-container">
          <header className="market-list-header">
            <div className="market-list-heading">
              <div className="market-list-breadcrumb">
                <span>Inventory</span>
                <span>/</span>
                <span>Market List</span>
              </div>

              <h1>Market List</h1>

              <p>
                Organize the ingredients and supplies you need to purchase.
              </p>
            </div>
          </header>

          <section className="market-list-panel">
            <div className="market-list-toolbar">
              <div className="market-list-toolbar-left">
                <button
                  type="button"
                  className="market-list-add-button"
                  onClick={openModal}
                >
                  <Plus size={17} />
                  Add Ingredient
                </button>

                <div className="market-list-filter">
                  <ListFilter size={16} />

                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    aria-label="Filter market list by stock status"
                  >
                    <option value="All">All Items</option>
                    <option value="Low Stock">Low Stock</option>
                    <option value="Out of Stock">Out of Stock</option>
                    <option value="Custom">Custom Items</option>
                  </select>
                </div>
              </div>

              <div className="market-list-search">
                <Search size={16} />

                <input
                  type="text"
                  placeholder="Search ingredients..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
              </div>
            </div>

            <div className="market-list-table-wrapper">
              <table className="market-list-table">
                <thead>
                  <tr>
                    <th>Ingredient / Product</th>
                    <th>Category</th>
                    <th>Current Stock</th>
                    <th>Stock Status</th>
                    <th>Quantity to Buy</th>
                    <th>Unit</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredMarketItems.length > 0 ? (
                    filteredMarketItems.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className="market-list-item-name">
                            <div className="market-list-item-icon">
                              <Package size={17} />
                            </div>

                            <span>{item.name}</span>
                          </div>
                        </td>

                        <td>
                          <span className="market-list-category">
                            {item.category}
                          </span>
                        </td>

                        <td>
                          <span className="market-list-current-stock">
                            {item.currentStock === "—"
                              ? "—"
                              : `${item.currentStock} ${item.stockUnit}`}
                          </span>
                        </td>

                        <td>
                          {item.status === "Low Stock" && (
                            <span className="market-list-status status-low">
                              <AlertTriangle size={13} />
                              Low Stock
                            </span>
                          )}

                          {item.status === "Out of Stock" && (
                            <span className="market-list-status status-out">
                              <AlertCircle size={13} />
                              Out of Stock
                            </span>
                          )}

                          {item.status === "In Stock" && (
                            <span className="market-list-status status-in">
                              <Check size={13} />
                              In Stock
                            </span>
                          )}

                          {item.status === "Custom" && (
                            <span className="market-list-status status-custom">
                              Custom
                            </span>
                          )}
                        </td>

                        <td>
                          <input
                            className="market-list-quantity-input"
                            type="number"
                            min="0.1"
                            step="0.1"
                            value={item.quantity}
                            onChange={(event) =>
                              updateQuantity(item.id, event.target.value)
                            }
                            aria-label={`Quantity to buy for ${item.name}`}
                          />
                        </td>

                        <td>
                          <select
                            className="market-list-unit-select"
                            value={item.unit}
                            onChange={(event) =>
                              updateUnit(item.id, event.target.value)
                            }
                            aria-label={`Unit for ${item.name}`}
                          >
                            {unitOptions.map((unit) => (
                              <option key={unit} value={unit}>
                                {unit}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="market-list-delete-button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove ${item.name}`}
                            title="Remove from market list"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7">
                        <div className="market-list-empty">
                          <div className="market-list-empty-icon">
                            <ShoppingBasket size={27} />
                          </div>

                          <h3>
                            {marketItems.length === 0
                              ? "Your market list is empty"
                              : "No matching ingredients"}
                          </h3>

                          <p>
                            {marketItems.length === 0
                              ? "Add ingredients from your inventory or enter products you need to purchase."
                              : "Try changing the filter or search for another item."}
                          </p>

                          {marketItems.length === 0 && (
                            <button
                              type="button"
                              onClick={openModal}
                              className="market-list-empty-button"
                            >
                              <Plus size={16} />
                              Add your first ingredient
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="market-list-table-footer">
              <span>
                Showing {filteredMarketItems.length} of {marketItems.length}{" "}
                listed {marketItems.length === 1 ? "item" : "items"}
              </span>

              <span>Changes are kept in this page for now.</span>
            </div>
          </section>

          <section className="market-list-export-section">
            <div className="market-list-export-note">
              <div className="market-list-export-icon">
                <FileSpreadsheet size={21} />
              </div>

              <div>
                <h3>Export your market list</h3>

                <p>
                  Choose a format and prepare a purchasing copy of your list.
                </p>
              </div>
            </div>

            <div className="market-list-export-controls">
              <select
                className="market-list-export-format"
                value={exportFormat}
                onChange={(event) => {
                  setExportFormat(event.target.value);
                  setExportFeedback("");
                }}
                aria-label="Choose export format"
                disabled={marketItems.length === 0}
              >
                <option value="xlsx">Excel Workbook (.xlsx)</option>
                <option value="csv">CSV File (.csv)</option>
                <option value="pdf">Save as PDF</option>
                <option value="print">Print List</option>
              </select>

              <button
                type="button"
                className="market-list-export-button"
                onClick={openExportModal}
                disabled={marketItems.length === 0}
                title={
                  marketItems.length === 0
                    ? "Add at least one item before exporting"
                    : `Review columns before ${exportButtonLabel.toLowerCase()}`
                }
              >
                {exportButtonIcon}
                Review & Export
              </button>
            </div>

            {exportFeedback && (
              <p className="market-list-export-feedback" role="status">
                {exportFeedback}
              </p>
            )}
          </section>
        </div>
      </main>

      {isExportModalOpen && (
        <div
          className="market-list-export-modal-overlay"
          onClick={closeExportModal}
        >
          <section
            className="market-list-export-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="market-list-export-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="market-list-export-modal-header">
              <div className="market-list-export-modal-heading">
                <div className="market-list-export-modal-icon">
                  {exportButtonIcon}
                </div>

                <div>
                  <span>EXPORT SETTINGS</span>
                  <h2 id="market-list-export-modal-title">
                    Customize your market list
                  </h2>
                  <p>
                    Choose which details should appear in your exported document.
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="market-list-export-modal-close"
                onClick={closeExportModal}
                aria-label="Close export settings"
              >
                <X size={19} />
              </button>
            </header>

            <div className="market-list-export-modal-body">
              <div className="market-list-export-modal-info">
                <div>
                  <strong>Purchasing details</strong>
                  <span>
                    These fields are always included in your market list.
                  </span>
                </div>

                <div className="market-list-export-required">
                  <span>Required</span>
                  <strong>3 columns</strong>
                </div>
              </div>

              <div className="market-list-export-column-grid">
                {exportColumns.map((column) => {
                  const isSelected =
                    column.required ||
                    selectedExportColumns.includes(column.id);

                  return (
                    <label
                      key={column.id}
                      className={`market-list-export-column ${
                        isSelected ? "selected" : ""
                      } ${column.required ? "required" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={column.required}
                        onChange={() => toggleExportColumn(column.id)}
                      />

                      <span className="market-list-export-column-check">
                        {isSelected && <Check size={13} />}
                      </span>

                      <span className="market-list-export-column-copy">
                        <strong>{column.label}</strong>
                        <small>
                          {column.required
                            ? "Always included"
                            : "Optional information"}
                        </small>
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="market-list-export-selection-tools">
                <span>
                  {selectedColumns.length} of {exportColumns.length} columns selected
                </span>

                <div>
                  <button
                    type="button"
                    onClick={selectAllExportColumns}
                    disabled={allOptionalColumnsSelected}
                  >
                    Select all
                  </button>

                  <button
                    type="button"
                    onClick={resetExportColumns}
                    disabled={hasDefaultColumnSelection}
                  >
                    Recommended only
                  </button>
                </div>
              </div>

              {exportFeedback && (
                <p className="market-list-export-modal-error" role="alert">
                  {exportFeedback}
                </p>
              )}
            </div>

            <footer className="market-list-export-modal-footer">
              <button
                type="button"
                className="market-list-export-cancel"
                onClick={closeExportModal}
              >
                Cancel
              </button>

              <button
                type="button"
                className="market-list-export-confirm"
                onClick={handleExport}
              >
                {exportButtonIcon}
                {exportButtonLabel}
              </button>
            </footer>
          </section>
        </div>
      )}

      {isModalOpen && (
        <div className="market-list-modal-overlay">
          <div className="market-list-modal">
            <div className="market-list-modal-header">
              <div className="market-list-modal-heading-icon">
                <ShoppingBasket size={20} />
              </div>

              <div className="market-list-modal-title">
                <h2>Add to Market List</h2>

                <p>
                  Choose inventory ingredients or add your own product.
                </p>
              </div>

              <button
                type="button"
                className="market-list-modal-close"
                onClick={closeModal}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            <div className="market-list-modal-tabs">
              <button
                type="button"
                className={modalTab === "inventory" ? "active" : ""}
                onClick={() => {
                  setModalTab("inventory");
                  setFormError("");
                }}
              >
                <Package size={15} />
                From Inventory
              </button>

              <button
                type="button"
                className={modalTab === "custom" ? "active" : ""}
                onClick={() => {
                  setModalTab("custom");
                  setFormError("");
                }}
              >
                <Plus size={15} />
                Custom Product
              </button>
            </div>

            {modalTab === "inventory" && (
              <div className="market-list-inventory-picker">
                <div className="market-list-picker-toolbar">
                  <div className="market-list-picker-label">
                    <strong>Select ingredients</strong>

                    <span>
                      Only low-stock and out-of-stock items are shown.
                    </span>
                  </div>

                  <div className="market-list-stock-options">
                    <button
                      type="button"
                      className={
                        inventoryView === "Low Stock" ? "active low" : ""
                      }
                      onClick={() => setInventoryView("Low Stock")}
                    >
                      <AlertTriangle size={13} />
                      Low Stock
                      <span>{lowStockCount}</span>
                    </button>

                    <button
                      type="button"
                      className={
                        inventoryView === "Out of Stock" ? "active out" : ""
                      }
                      onClick={() => setInventoryView("Out of Stock")}
                    >
                      <AlertCircle size={13} />
                      Out of Stock
                      <span>{outOfStockCount}</span>
                    </button>

                    <button
                      type="button"
                      className={
                        inventoryView === "Both" ? "active both" : ""
                      }
                      onClick={() => setInventoryView("Both")}
                    >
                      Both
                      <span>{lowStockCount + outOfStockCount}</span>
                    </button>
                  </div>

                  <div className="market-list-picker-search">
                    <Search size={15} />

                    <input
                      type="text"
                      placeholder="Search ingredients..."
                      value={inventorySearch}
                      onChange={(event) =>
                        setInventorySearch(event.target.value)
                      }
                    />
                  </div>

                  <label className="market-list-select-all">
                    <span>
                      <strong>Select all</strong>

                      <small>
                        {availableInventory.length} matching ingredients
                      </small>
                    </span>

                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      disabled={availableInventory.length === 0}
                    />
                  </label>
                </div>

                <div className="market-list-picker-list">
                  {availableInventory.length > 0 ? (
                    availableInventory.map((item) => (
                      <label
                        className={`market-list-picker-item ${
                          selectedInventoryIds.includes(item.id)
                            ? "selected"
                            : ""
                        }`}
                        key={item.id}
                      >
                        <input
                          type="checkbox"
                          checked={selectedInventoryIds.includes(item.id)}
                          onChange={() =>
                            toggleInventorySelection(item.id)
                          }
                        />

                        <div className="market-list-picker-item-icon">
                          <Package size={17} />
                        </div>

                        <div className="market-list-picker-item-info">
                          <strong>{item.name}</strong>
                          <span>{item.category}</span>
                        </div>

                        <div className="market-list-picker-item-stock">
                          <strong>
                            {item.currentStock} {item.stockUnit}
                          </strong>

                          <span
                            className={
                              item.status === "Out of Stock" ? "out" : "low"
                            }
                          >
                            {item.status}
                          </span>
                        </div>
                      </label>
                    ))
                  ) : (
                    <div className="market-list-picker-empty">
                      <Package size={23} />
                      <strong>No available ingredients</strong>

                      <span>
                        Try another stock filter or search term.
                      </span>
                    </div>
                  )}
                </div>

                <div className="market-list-picker-footer">
                  <span>
                    {selectedInventoryIds.length} selected
                  </span>

                  <div>
                    <button
                      type="button"
                      className="market-list-cancel-button"
                      onClick={closeModal}
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      className="market-list-confirm-button"
                      onClick={addSelectedInventory}
                      disabled={selectedInventoryIds.length === 0}
                    >
                      <Plus size={15} />
                      Add Selected
                    </button>
                  </div>
                </div>
              </div>
            )}

            {modalTab === "custom" && (
              <form
                className="market-list-custom-form"
                onSubmit={addCustomProduct}
              >
                <div className="market-list-form-group">
                  <label htmlFor="custom-product-name">
                    Ingredient / Product Name
                  </label>

                  <input
                    id="custom-product-name"
                    type="text"
                    name="name"
                    placeholder="e.g. Plastic containers"
                    value={productForm.name}
                    onChange={handleProductFormChange}
                    autoFocus
                  />
                </div>

                <div className="market-list-form-group">
                  <label htmlFor="custom-product-category">Category</label>

                  <select
                    id="custom-product-category"
                    name="category"
                    value={productForm.category}
                    onChange={handleProductFormChange}
                  >
                    <option value="Other">Other</option>
                    <option value="Meat">Meat</option>
                    <option value="Meat & Poultry">Meat & Poultry</option>
                    <option value="Pantry">Pantry</option>
                    <option value="Produce">Produce</option>
                    <option value="Dairy">Dairy</option>
                    <option value="Drinks">Drinks</option>
                    <option value="Packaging">Packaging</option>
                    <option value="Cleaning Supplies">
                      Cleaning Supplies
                    </option>
                  </select>
                </div>

                <div className="market-list-form-row">
                  <div className="market-list-form-group">
                    <label htmlFor="custom-product-quantity">
                      Quantity to Buy
                    </label>

                    <input
                      id="custom-product-quantity"
                      type="number"
                      name="quantity"
                      min="0.1"
                      step="0.1"
                      value={productForm.quantity}
                      onChange={handleProductFormChange}
                    />
                  </div>

                  <div className="market-list-form-group">
                    <label htmlFor="custom-product-unit">Unit</label>

                    <select
                      id="custom-product-unit"
                      name="unit"
                      value={productForm.unit}
                      onChange={handleProductFormChange}
                    >
                      {unitOptions.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {formError && (
                  <p className="market-list-form-error">{formError}</p>
                )}

                <div className="market-list-custom-actions">
                  <button
                    type="button"
                    className="market-list-cancel-button"
                    onClick={closeModal}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="market-list-confirm-button"
                  >
                    <Plus size={15} />
                    Add to List
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default MarketList;