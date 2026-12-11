import "./Gallery.css";

const Gallery = () => {
    const openGallery = () => {
        window.location.assign("/gallery");
    };

    return (
        <div className="gallery">
            <div className="gallery-header">
                <h1>
                    From our <span className="ignited1">Kitchen</span>
                </h1>

                <p>
                    Freshly prepared with care, our dishes bring together
                    comforting flavors, generous portions, and the homemade
                    touch that makes every meal at Chatabs worth coming back for.
                </p>
            </div>

            <div className="gallery-grid">
                <div className="gallery-card">
                    <div className="gallery-text">
                        <h2>Captured: June 12, 2026</h2>
                        <p>By: Juan Dela Cruz</p>
                    </div>
                </div>

                <div className="gallery-card"></div>

                <div className="gallery-card"></div>

                <div className="gallery-card"></div>

                <div
                    className="gallery-card"
                    role="button"
                    tabIndex={0}
                    onClick={openGallery}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            openGallery();
                        }
                    }}
                >
                    <h3>+36</h3>
                </div>
            </div>
        </div>
    );
};

export default Gallery;