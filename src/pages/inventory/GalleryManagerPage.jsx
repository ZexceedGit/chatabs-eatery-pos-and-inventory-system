
import { useCallback, useEffect, useMemo, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/GalleryManagerPage.css";
import {
    Plus,
    Search,
    Image as ImageIcon,
    ImagePlus,
    Edit3,
    Trash2,
    X,
    Check,
    Eye,
    EyeOff,
    RefreshCw,
    Upload
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const emptyForm = {
    title: "",
    description: "",
    image: ""
};

const formatImageUrl = (imagePath) => {
    if (!imagePath) return "";

    if (
        imagePath.startsWith("http://") ||
        imagePath.startsWith("https://") ||
        imagePath.startsWith("data:")
    ) {
        return imagePath;
    }

    return `${API_BASE_URL}${imagePath.startsWith("/") ? "" : "/"}${imagePath}`;
};

const normalizePhoto = (photo) => {
    const imagePath =
        photo.imagePath ??
        photo.image_path ??
        photo.photoPath ??
        photo.photo_path ??
        photo.imageUrl ??
        photo.image_url ??
        photo.filePath ??
        photo.file_path ??
        photo.image ??
        "";

    return {
        id: String(photo.id),
        title: String(photo.title ?? photo.name ?? "Untitled Photo"),
        description: String(photo.description ?? photo.caption ?? ""),
        image: formatImageUrl(
            typeof imagePath === "string" ? imagePath : ""
        ),
        status:
            String(photo.status || "draft").toLowerCase() === "published"
                ? "Published"
                : "Draft",
        date:
            photo.updatedAt ??
            photo.updated_at ??
            photo.createdAt ??
            photo.created_at ??
            null
    };
};

const formatDate = (value) => {
    if (!value) return "Date unavailable";

    const date = new Date(String(value).replace(" ", "T"));

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return date.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
};

const GalleryManagerPage = () => {
    const [photos, setPhotos] = useState([]);
    const [activeFilter, setActiveFilter] = useState("All Photos");
    const [searchQuery, setSearchQuery] = useState("");

    const [editorOpen, setEditorOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [photoForm, setPhotoForm] = useState(emptyForm);
    const [imageFile, setImageFile] = useState(null);
    const [removeCurrentImage, setRemoveCurrentImage] = useState(false);

    const [previewPhoto, setPreviewPhoto] = useState(null);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [busyPhotoId, setBusyPhotoId] = useState(null);

    const [formError, setFormError] = useState("");
    const [imageError, setImageError] = useState("");
    const [pageError, setPageError] = useState("");
    const [notice, setNotice] = useState("");

    const loadPhotos = useCallback(async (manual = false) => {
        if (manual) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setPageError("");

        try {
            const response = await fetch(`${API_BASE_URL}/api/gallery`, {
                credentials: "include"
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to load gallery photos."
                );
            }

            const rows =
                payload.gallery ??
                payload.photos ??
                payload.items ??
                payload.data?.gallery ??
                payload.data?.photos ??
                [];

            if (!Array.isArray(rows)) {
                throw new Error("Invalid gallery response.");
            }

            setPhotos(rows.map(normalizePhoto));
        } catch (error) {
            setPageError(
                error.message || "Unable to connect to the gallery service."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadPhotos();
    }, [loadPhotos]);

    const publishedCount = photos.filter(
        (photo) => photo.status === "Published"
    ).length;

    const draftCount = photos.filter(
        (photo) => photo.status === "Draft"
    ).length;

    const filteredPhotos = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return photos.filter((photo) => {
            const matchesFilter =
                activeFilter === "All Photos" ||
                photo.status === activeFilter;

            const matchesSearch =
                photo.title.toLowerCase().includes(query) ||
                photo.description.toLowerCase().includes(query);

            return matchesFilter && matchesSearch;
        });
    }, [photos, activeFilter, searchQuery]);

    const resetEditor = () => {
        setEditorOpen(false);
        setEditingId(null);
        setPhotoForm(emptyForm);
        setImageFile(null);
        setRemoveCurrentImage(false);
        setFormError("");
        setImageError("");
    };

    const openEditor = (photo = null) => {
        if (photo) {
            setEditingId(photo.id);
            setPhotoForm({
                title: photo.title,
                description: photo.description,
                image: photo.image
            });
        } else {
            setEditingId(null);
            setPhotoForm(emptyForm);
        }

        setImageFile(null);
        setRemoveCurrentImage(false);
        setFormError("");
        setImageError("");
        setEditorOpen(true);
        setPreviewPhoto(null);
    };

    const closeEditor = () => {
        if (saving) return;
        resetEditor();
    };

    const handleFormChange = (event) => {
        const { name, value } = event.target;

        setPhotoForm((current) => ({
            ...current,
            [name]: value
        }));
    };

    const handleImageUpload = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            setImageError("Please select a JPG, PNG, or WEBP image.");
            event.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setImageError("Image size must not exceed 5 MB.");
            event.target.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            setPhotoForm((current) => ({
                ...current,
                image: String(reader.result || "")
            }));

            setImageFile(file);
            setRemoveCurrentImage(false);
            setImageError("");
            setFormError("");
        };

        reader.onerror = () => {
            setImageError("Unable to read this image. Please try again.");
        };

        reader.readAsDataURL(file);
        event.target.value = "";
    };

    const removeImage = () => {
        setPhotoForm((current) => ({
            ...current,
            image: ""
        }));

        setImageFile(null);
        setRemoveCurrentImage(true);
        setImageError("");
    };

    const savePhoto = async (status) => {
        const title = photoForm.title.trim();

        if (!title) {
            setFormError("Please enter a photo title.");
            return;
        }

        if (!photoForm.image) {
            setImageError("Please upload a gallery image.");
            return;
        }

        setSaving(true);
        setFormError("");
        setImageError("");
        setPageError("");
        setNotice("");

        try {
            const formData = new FormData();

            formData.set("title", title);
            formData.set("description", photoForm.description.trim());
            formData.set("status", status.toLowerCase());
            formData.set("removeImage", String(removeCurrentImage));

            if (imageFile) {
                formData.set("image", imageFile);
            }

            const response = await fetch(
                editingId
                    ? `${API_BASE_URL}/api/gallery/${editingId}`
                    : `${API_BASE_URL}/api/gallery`,
                {
                    method: editingId ? "PUT" : "POST",
                    credentials: "include",
                    body: formData
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to save the gallery photo."
                );
            }

            setNotice(
                payload.message ||
                (
                    status === "Published"
                        ? "Photo published successfully."
                        : "Photo saved as draft."
                )
            );

            resetEditor();
            await loadPhotos(true);
        } catch (error) {
            setFormError(
                error.message || "Unable to save the gallery photo."
            );
        } finally {
            setSaving(false);
        }
    };

    const updatePhotoStatus = async (photo) => {
        const nextStatus =
            photo.status === "Published" ? "Draft" : "Published";

        setBusyPhotoId(photo.id);
        setPageError("");
        setNotice("");

        try {
            const formData = new FormData();

            formData.set("title", photo.title);
            formData.set("description", photo.description || "");
            formData.set("status", nextStatus.toLowerCase());
            formData.set("removeImage", "false");

            const response = await fetch(
                `${API_BASE_URL}/api/gallery/${photo.id}`,
                {
                    method: "PUT",
                    credentials: "include",
                    body: formData
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to update photo status."
                );
            }

            const updatedPhoto = payload.photo
                ? normalizePhoto(payload.photo)
                : null;

            setPhotos((current) =>
                current.map((item) =>
                    item.id === photo.id
                        ? updatedPhoto || { ...item, status: nextStatus }
                        : item
                )
            );

            setPreviewPhoto((current) =>
                current?.id === photo.id
                    ? updatedPhoto || { ...current, status: nextStatus }
                    : current
            );

            setNotice(
                nextStatus === "Published"
                    ? "Photo published successfully."
                    : "Photo unpublished and saved as draft."
            );
        } catch (error) {
            setPageError(
                error.message || "Unable to update photo status."
            );
        } finally {
            setBusyPhotoId(null);
        }
    };

    const deletePhoto = async (photo) => {
        const confirmed = window.confirm(
            `Delete "${photo.title}"? This action cannot be undone.`
        );

        if (!confirmed) return;

        setBusyPhotoId(photo.id);
        setPageError("");
        setNotice("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/gallery/${photo.id}`,
                {
                    method: "DELETE",
                    credentials: "include"
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to delete this photo."
                );
            }

            setPhotos((current) =>
                current.filter((item) => item.id !== photo.id)
            );

            setPreviewPhoto((current) =>
                current?.id === photo.id ? null : current
            );

            setNotice(payload.message || "Photo deleted successfully.");
        } catch (error) {
            setPageError(
                error.message || "Unable to delete this photo."
            );
        } finally {
            setBusyPhotoId(null);
        }
    };

    const filterOptions = [
        { label: "All Photos", count: photos.length },
        { label: "Published", count: publishedCount },
        { label: "Draft", count: draftCount }
    ];

    return (
        <div className="gallery-manager-page">
            <InventoryBar activePage="Gallery" />

            <main className="gallery-manager-main">
                <div className="gallery-manager-container">
                    <header className="gallery-manager-header">
                        <div>
                            <div className="gallery-manager-breadcrumb">
                                <span>Website Content</span>
                                <span>/</span>
                                <span>Gallery</span>
                            </div>

                            <h1>Gallery</h1>

                            <p>
                                Manage the photos displayed on your website.
                            </p>
                        </div>

                        <div className="gallery-manager-header-actions">
                            <button
                                type="button"
                                className="gallery-manager-refresh"
                                onClick={() => loadPhotos(true)}
                                disabled={refreshing || loading}
                                aria-label="Refresh gallery"
                            >
                                <RefreshCw
                                    size={16}
                                    className={refreshing ? "refreshing" : ""}
                                />
                            </button>

                            <button
                                type="button"
                                className="gallery-manager-add-button"
                                onClick={() => openEditor()}
                            >
                                <Plus size={17} />
                                Add Photo
                            </button>
                        </div>
                    </header>

                    {notice && (
                        <div
                            className="gallery-manager-notice"
                            role="status"
                        >
                            <Check size={15} />
                            <span>{notice}</span>

                            <button
                                type="button"
                                onClick={() => setNotice("")}
                                aria-label="Dismiss notice"
                            >
                                <X size={15} />
                            </button>
                        </div>
                    )}

                    {pageError && (
                        <div
                            className="gallery-manager-error"
                            role="alert"
                        >
                            <span>{pageError}</span>

                            <button
                                type="button"
                                onClick={() => loadPhotos(true)}
                                disabled={refreshing}
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    <section className="gallery-manager-toolbar">
                        <div className="gallery-manager-filters">
                            {filterOptions.map((filter) => (
                                <button
                                    type="button"
                                    key={filter.label}
                                    className={
                                        activeFilter === filter.label
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        setActiveFilter(filter.label)
                                    }
                                >
                                    {filter.label}
                                    <span>{filter.count}</span>
                                </button>
                            ))}
                        </div>

                        <label className="gallery-manager-search">
                            <Search size={16} />

                            <input
                                type="text"
                                placeholder="Search photos..."
                                value={searchQuery}
                                onChange={(event) =>
                                    setSearchQuery(event.target.value)
                                }
                            />

                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    aria-label="Clear search"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </label>
                    </section>

                    <section className="gallery-manager-grid">
                        {loading ? (
                            <div className="gallery-manager-empty">
                                <RefreshCw size={23} />
                                <strong>Loading gallery...</strong>
                            </div>
                        ) : filteredPhotos.length > 0 ? (
                            filteredPhotos.map((photo) => (
                                <article
                                    className="gallery-manager-card"
                                    key={photo.id}
                                >
                                    <button
                                        type="button"
                                        className="gallery-manager-photo"
                                        onClick={() => setPreviewPhoto(photo)}
                                        aria-label={`Preview ${photo.title}`}
                                    >
                                        {photo.image ? (
                                            <img
                                                src={photo.image}
                                                alt={photo.title}
                                            />
                                        ) : (
                                            <div className="gallery-manager-image-fallback">
                                                <ImageIcon size={30} />
                                            </div>
                                        )}

                                        <span className="gallery-manager-preview-indicator">
                                            <Eye size={15} />
                                        </span>
                                    </button>

                                    <div className="gallery-manager-card-details">
                                        <div className="gallery-manager-card-heading">
                                            <div>
                                                <h3>{photo.title}</h3>
                                                <span>
                                                    {formatDate(photo.date)}
                                                </span>
                                            </div>

                                            <span
                                                className={`gallery-manager-status ${
                                                    photo.status.toLowerCase()
                                                }`}
                                            >
                                                {photo.status}
                                            </span>
                                        </div>

                                        {photo.description && (
                                            <p className="gallery-manager-description">
                                                {photo.description}
                                            </p>
                                        )}

                                        <div className="gallery-manager-card-actions">
                                            <button
                                                type="button"
                                                onClick={() => openEditor(photo)}
                                                disabled={busyPhotoId === photo.id}
                                            >
                                                <Edit3 size={14} />
                                                Edit
                                            </button>

                                            <button
                                                type="button"
                                                className={
                                                    photo.status === "Published"
                                                        ? "unpublish"
                                                        : "publish"
                                                }
                                                onClick={() =>
                                                    updatePhotoStatus(photo)
                                                }
                                                disabled={busyPhotoId === photo.id}
                                            >
                                                {photo.status === "Published" ? (
                                                    <EyeOff size={14} />
                                                ) : (
                                                    <Check size={14} />
                                                )}

                                                {photo.status === "Published"
                                                    ? "Unpublish"
                                                    : "Publish"}
                                            </button>

                                            <button
                                                type="button"
                                                className="delete"
                                                onClick={() => deletePhoto(photo)}
                                                disabled={busyPhotoId === photo.id}
                                                aria-label={`Delete ${photo.title}`}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            ))
                        ) : (
                            <div className="gallery-manager-empty">
                                <div className="gallery-manager-empty-icon">
                                    <ImageIcon size={25} />
                                </div>

                                <strong>
                                    {searchQuery
                                        ? "No matching photos"
                                        : activeFilter === "All Photos"
                                            ? "Your gallery is empty"
                                            : `No ${activeFilter.toLowerCase()} photos`}
                                </strong>

                                <p>
                                    {searchQuery
                                        ? "Try another search term."
                                        : activeFilter === "All Photos"
                                            ? "Add your first photo to start building your website gallery."
                                            : "Photos in this category will appear here."}
                                </p>

                                {activeFilter === "All Photos" &&
                                    !searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => openEditor()}
                                        >
                                            <Plus size={15} />
                                            Add your first photo
                                        </button>
                                    )}
                            </div>
                        )}
                    </section>

                    {!loading && filteredPhotos.length > 0 && (
                        <div className="gallery-manager-footer">
                            Showing {filteredPhotos.length} of {photos.length} photos
                        </div>
                    )}
                </div>
            </main>

            {editorOpen && (
                <div
                    className="gallery-manager-overlay"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            closeEditor();
                        }
                    }}
                >
                    <section
                        className="gallery-manager-editor"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="gallery-manager-editor-title"
                    >
                        <header className="gallery-manager-modal-header">
                            <div>
                                <h2 id="gallery-manager-editor-title">
                                    {editingId ? "Edit Photo" : "Add Photo"}
                                </h2>
                                <p>
                                    Upload an image for the website gallery.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeEditor}
                                disabled={saving}
                                aria-label="Close editor"
                            >
                                <X size={19} />
                            </button>
                        </header>

                        <div className="gallery-manager-editor-body">
                            <div className="gallery-manager-editor-image">
                                {photoForm.image ? (
                                    <img
                                        src={photoForm.image}
                                        alt="Gallery preview"
                                    />
                                ) : (
                                    <div className="gallery-manager-upload-placeholder">
                                        <ImagePlus size={31} />
                                        <strong>No image selected</strong>
                                        <span>
                                            Upload a photo to see its preview.
                                        </span>
                                    </div>
                                )}
                            </div>

                            <input
                                type="file"
                                id="gallery-manager-file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleImageUpload}
                                hidden
                            />

                            <div className="gallery-manager-upload-controls">
                                <label
                                    htmlFor="gallery-manager-file"
                                    className="gallery-manager-upload-button"
                                >
                                    <Upload size={15} />
                                    Choose Image
                                </label>

                                {photoForm.image && (
                                    <button
                                        type="button"
                                        className="gallery-manager-remove-image"
                                        onClick={removeImage}
                                    >
                                        <X size={14} />
                                        Remove
                                    </button>
                                )}
                            </div>

                            <p className="gallery-manager-upload-hint">
                                JPG, PNG, or WEBP. Maximum file size: 5 MB.
                            </p>

                            {imageError && (
                                <p className="gallery-manager-form-error">
                                    {imageError}
                                </p>
                            )}

                            <div className="gallery-manager-form-fields">
                                <div className="gallery-manager-field">
                                    <label htmlFor="gallery-manager-title">
                                        Photo Title
                                    </label>

                                    <input
                                        id="gallery-manager-title"
                                        name="title"
                                        type="text"
                                        placeholder="Enter a photo title..."
                                        value={photoForm.title}
                                        onChange={handleFormChange}
                                        maxLength={120}
                                    />

                                    <span>
                                        {photoForm.title.length}/120
                                    </span>
                                </div>

                                <div className="gallery-manager-field">
                                    <label htmlFor="gallery-manager-description">
                                        Description
                                        <span>Optional</span>
                                    </label>

                                    <textarea
                                        id="gallery-manager-description"
                                        name="description"
                                        placeholder="Write a short image description..."
                                        value={photoForm.description}
                                        onChange={handleFormChange}
                                        rows={3}
                                        maxLength={500}
                                    />

                                    <span>
                                        {photoForm.description.length}/500
                                    </span>
                                </div>
                            </div>

                            {formError && (
                                <p className="gallery-manager-form-error">
                                    {formError}
                                </p>
                            )}
                        </div>

                        <footer className="gallery-manager-modal-footer">
                            <button
                                type="button"
                                className="gallery-manager-cancel"
                                onClick={closeEditor}
                                disabled={saving}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="gallery-manager-save-draft"
                                onClick={() => savePhoto("Draft")}
                                disabled={saving}
                            >
                                {saving ? (
                                    <RefreshCw size={15} />
                                ) : (
                                    "Save Draft"
                                )}
                            </button>

                            <button
                                type="button"
                                className="gallery-manager-publish"
                                onClick={() => savePhoto("Published")}
                                disabled={saving}
                            >
                                {saving ? (
                                    <RefreshCw size={15} />
                                ) : (
                                    <>
                                        <Check size={15} />
                                        Publish
                                    </>
                                )}
                            </button>
                        </footer>
                    </section>
                </div>
            )}

            {previewPhoto && (
                <div
                    className="gallery-manager-preview-overlay"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            setPreviewPhoto(null);
                        }
                    }}
                >
                    <section
                        className="gallery-manager-preview-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Photo preview"
                    >
                        <button
                            type="button"
                            className="gallery-manager-preview-close"
                            onClick={() => setPreviewPhoto(null)}
                            aria-label="Close preview"
                        >
                            <X size={20} />
                        </button>

                        {previewPhoto.image && (
                            <img
                                src={previewPhoto.image}
                                alt={previewPhoto.title}
                            />
                        )}

                        <div className="gallery-manager-preview-details">
                            <div>
                                <span
                                    className={`gallery-manager-status ${
                                        previewPhoto.status.toLowerCase()
                                    }`}
                                >
                                    {previewPhoto.status}
                                </span>

                                <h2>{previewPhoto.title}</h2>

                                {previewPhoto.description && (
                                    <p>{previewPhoto.description}</p>
                                )}
                            </div>

                            <div className="gallery-manager-preview-actions">
                                <button
                                    type="button"
                                    onClick={() => openEditor(previewPhoto)}
                                >
                                    <Edit3 size={14} />
                                    Edit
                                </button>

                                <button
                                    type="button"
                                    onClick={() => updatePhotoStatus(previewPhoto)}
                                    disabled={busyPhotoId === previewPhoto.id}
                                >
                                    {previewPhoto.status === "Published"
                                        ? <EyeOff size={14} />
                                        : <Check size={14} />}

                                    {previewPhoto.status === "Published"
                                        ? "Unpublish"
                                        : "Publish"}
                                </button>

                                <button
                                    type="button"
                                    className="delete"
                                    onClick={() => deletePhoto(previewPhoto)}
                                    disabled={busyPhotoId === previewPhoto.id}
                                >
                                    <Trash2 size={14} />
                                    Delete
                                </button>
                            </div>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};

export default GalleryManagerPage;
