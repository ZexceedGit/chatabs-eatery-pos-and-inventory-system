import { useCallback, useEffect, useMemo, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/GalleryManagerPage.css";
import {
    Plus,
    Search,
    Image as ImageIcon,
    X,
    Check,
    RefreshCw,
    Upload,
    Pencil,
    Trash2
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const MAX_IMAGES = 10;

const emptyForm = {
    caption: ""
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

    return `${API_BASE_URL.replace(/\/+$/, "")}${imagePath.startsWith("/") ? "" : "/"}${imagePath}`;
};

const normalizeImage = (image, index) => {
    const imagePath =
        image.imagePath ??
        image.image_path ??
        image.path ??
        image.url ??
        "";

    return {
        id: String(image.id ?? index),
        image: formatImageUrl(
            typeof imagePath === "string" ? imagePath : ""
        ),
        sortOrder: Number(image.sortOrder ?? image.sort_order ?? index)
    };
};

const normalizePost = (post) => {
    const images = Array.isArray(post.images)
        ? post.images
        : Array.isArray(post.photos)
            ? post.photos
            : [];

    return {
        id: String(post.id),
        caption: String(post.caption ?? ""),
        createdAt:
            post.createdAt ??
            post.created_at ??
            post.date ??
            null,
        images: images
            .map(normalizeImage)
            .filter((image) => image.image)
            .sort((first, second) => first.sortOrder - second.sortOrder)
    };
};

const formatPublishedDate = (value) => {
    if (!value) return "Publication date unavailable";

    const date = new Date(String(value).replace(" ", "T"));

    if (Number.isNaN(date.getTime())) {
        return "Publication date unavailable";
    }

    return `Published ${date.toLocaleDateString("en-PH", {
        month: "long",
        day: "numeric",
        year: "numeric"
    })}`;
};

const readImageFile = (file) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
            resolve({
                file,
                preview: String(reader.result || "")
            });
        };

        reader.onerror = () => {
            reject(new Error(`Unable to read ${file.name}.`));
        };

        reader.readAsDataURL(file);
    });

const GalleryManagerPage = () => {
    const [posts, setPosts] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");

    const [editorOpen, setEditorOpen] = useState(false);
    const [editingPost, setEditingPost] = useState(null);
    const [postForm, setPostForm] = useState(emptyForm);
    const [imageFiles, setImageFiles] = useState([]);

    const [previewPhoto, setPreviewPhoto] = useState(null);
    const [confirmDeletePost, setConfirmDeletePost] = useState(null);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [busyPostId, setBusyPostId] = useState(null);

    const [formError, setFormError] = useState("");
    const [imageError, setImageError] = useState("");
    const [pageError, setPageError] = useState("");

    const [feedback, setFeedback] = useState(null);

    const loadPosts = useCallback(async (manual = false) => {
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
                    payload.message || "Unable to load gallery posts."
                );
            }

            const rows = Array.isArray(payload.posts)
                ? payload.posts
                : [];

            setPosts(rows.map(normalizePost));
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
        loadPosts();
    }, [loadPosts]);

    const totalPhotos = useMemo(
        () => posts.reduce(
            (total, post) => total + post.images.length,
            0
        ),
        [posts]
    );

    const galleryPhotos = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return posts.flatMap((post) =>
            post.images.map((photo) => ({
                ...photo,
                post
            }))
        ).filter(({ post }) =>
            !query ||
            post.caption.toLowerCase().includes(query)
        );
    }, [posts, searchQuery]);

    const resetEditor = () => {
        setEditorOpen(false);
        setEditingPost(null);
        setPostForm(emptyForm);
        setImageFiles([]);
        setFormError("");
        setImageError("");
    };

    const openEditor = (post = null) => {
        setEditingPost(post);

        setPostForm({
            caption: post?.caption || ""
        });

        setImageFiles([]);
        setFormError("");
        setImageError("");
        setEditorOpen(true);
        setPreviewPhoto(null);
    };

    const closeEditor = () => {
        if (saving) return;
        resetEditor();
    };

    const handleCaptionChange = (event) => {
        setPostForm((current) => ({
            ...current,
            caption: event.target.value
        }));

        setFormError("");
    };

    const handleImageUpload = async (event) => {
        const selectedFiles = Array.from(event.target.files || []);

        event.target.value = "";

        if (selectedFiles.length === 0) return;

        const existingCount =
            (editingPost?.images.length || 0) + imageFiles.length;

        if (existingCount + selectedFiles.length > MAX_IMAGES) {
            setImageError(
                `An upload can contain up to ${MAX_IMAGES} photos.`
            );
            return;
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        const validFiles = [];

        for (const file of selectedFiles) {
            if (!allowedTypes.includes(file.type)) {
                setImageError(
                    `${file.name} is not supported. Use JPG, PNG, or WEBP.`
                );
                return;
            }

            if (file.size > 5 * 1024 * 1024) {
                setImageError(
                    `${file.name} exceeds the 5 MB image limit.`
                );
                return;
            }

            validFiles.push(file);
        }

        try {
            const previews = await Promise.all(
                validFiles.map(readImageFile)
            );

            setImageFiles((current) => [
                ...current,
                ...previews
            ]);

            setImageError("");
            setFormError("");
        } catch (error) {
            setImageError(
                error.message || "Unable to read the selected images."
            );
        }
    };

    const removeSelectedImage = (index) => {
        setImageFiles((current) =>
            current.filter((_, imageIndex) => imageIndex !== index)
        );

        setImageError("");
    };

    const savePost = async (event) => {
        event.preventDefault();

        if (!editingPost && imageFiles.length === 0) {
            setImageError("Please upload at least one photo.");
            return;
        }

        if (
            editingPost &&
            editingPost.images.length + imageFiles.length === 0
        ) {
            setImageError("An upload must contain at least one photo.");
            return;
        }

        const isEditing = Boolean(editingPost);

        setSaving(true);
        setFormError("");
        setImageError("");
        setPageError("");

        try {
            const formData = new FormData();

            formData.set("caption", postForm.caption.trim());

            imageFiles.forEach(({ file }) => {
                formData.append("images", file);
            });

            const response = await fetch(
                isEditing
                    ? `${API_BASE_URL}/api/gallery/${editingPost.id}`
                    : `${API_BASE_URL}/api/gallery`,
                {
                    method: isEditing ? "PUT" : "POST",
                    credentials: "include",
                    body: formData
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to save the gallery upload."
                );
            }

            resetEditor();
            await loadPosts(true);

            setFeedback({
                title: isEditing ? "Changes saved" : "Photos published",
                message: isEditing
                    ? "Your gallery upload has been updated successfully."
                    : "Your photos have been published to the gallery successfully."
            });
        } catch (error) {
            setFormError(
                error.message || "Unable to save the gallery upload."
            );
        } finally {
            setSaving(false);
        }
    };

    const deletePost = async () => {
        if (!confirmDeletePost) return;

        const post = confirmDeletePost;

        setDeleting(true);
        setBusyPostId(post.id);
        setPageError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/gallery/${post.id}`,
                {
                    method: "DELETE",
                    credentials: "include"
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to delete this upload."
                );
            }

            setPosts((current) =>
                current.filter((item) => item.id !== post.id)
            );

            setPreviewPhoto((current) =>
                current?.post?.id === post.id ? null : current
            );

            setConfirmDeletePost(null);

            setFeedback({
                title: "Upload deleted",
                message: "The gallery upload and its associated photos have been deleted."
            });
        } catch (error) {
            setPageError(
                error.message || "Unable to delete the gallery upload."
            );
            setConfirmDeletePost(null);
        } finally {
            setDeleting(false);
            setBusyPostId(null);
        }
    };

    const openPhotoPreview = (photo, post) => {
        setPreviewPhoto({
            ...photo,
            post
        });
    };

    const renderPhoto = (photo, post) => (
        <article
            className="gallery-manager-photo-card"
            key={`${post.id}-${photo.id}`}
        >
            <div className="gallery-manager-photo-media">
                <button
                    type="button"
                    className="gallery-manager-image-button"
                    onClick={() => openPhotoPreview(photo, post)}
                    aria-label="Preview gallery photo"
                >
                    <img
                        src={photo.image}
                        alt={post.caption || "Chatabs gallery photo"}
                        loading="lazy"
                    />
                </button>

                <div className="gallery-manager-photo-actions">
                    <button
                        type="button"
                        onClick={() => openEditor(post)}
                        disabled={busyPostId === post.id}
                        aria-label="Edit gallery upload"
                        title="Edit"
                    >
                        <Pencil size={15} />
                    </button>

                    <button
                        type="button"
                        className="delete"
                        onClick={() => setConfirmDeletePost(post)}
                        disabled={busyPostId === post.id}
                        aria-label="Delete gallery upload"
                        title="Delete"
                    >
                        <Trash2 size={15} />
                    </button>
                </div>
            </div>

            <div className="gallery-manager-photo-info">
                <h3>{post.caption.trim() || "Untitled"}</h3>
                <span>{formatPublishedDate(post.createdAt)}</span>
            </div>
        </article>
    );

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
                                Manage the photos published on your website.
                            </p>
                        </div>

                        <div className="gallery-manager-header-actions">
                            <button
                                type="button"
                                className="gallery-manager-refresh"
                                onClick={() => loadPosts(true)}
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
                                Add Photos
                            </button>
                        </div>
                    </header>

                    {pageError && (
                        <div
                            className="gallery-manager-error"
                            role="alert"
                        >
                            <span>{pageError}</span>

                            <button
                                type="button"
                                onClick={() => loadPosts(true)}
                                disabled={refreshing}
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    <section className="gallery-manager-toolbar">
                        <div className="gallery-manager-photo-count">
                            <strong>{totalPhotos}</strong>
                            <span>
                                {totalPhotos === 1 ? "Photo" : "Photos"}
                            </span>
                        </div>

                        <label className="gallery-manager-search">
                            <Search size={16} />

                            <input
                                type="text"
                                placeholder="Search gallery titles..."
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

                    {loading ? (
                        <div className="gallery-manager-empty">
                            <RefreshCw
                                size={23}
                                className="refreshing"
                            />
                            <strong>Loading gallery...</strong>
                        </div>
                    ) : galleryPhotos.length > 0 ? (
                        <section className="gallery-manager-photo-grid">
                            {galleryPhotos.map(({ post, ...photo }) =>
                                renderPhoto(photo, post)
                            )}
                        </section>
                    ) : (
                        <div className="gallery-manager-empty">
                            <div className="gallery-manager-empty-icon">
                                <ImageIcon size={26} />
                            </div>

                            <strong>
                                {searchQuery
                                    ? "No matching photos"
                                    : "Your gallery is empty"}
                            </strong>

                            <p>
                                {searchQuery
                                    ? "Try another search term."
                                    : "Add your first photos to publish them on your website."}
                            </p>

                            {!searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => openEditor()}
                                >
                                    <Plus size={15} />
                                    Add Photos
                                </button>
                            )}
                        </div>
                    )}

                    {!loading && galleryPhotos.length > 0 && (
                        <div className="gallery-manager-footer">
                            Showing {galleryPhotos.length} of {totalPhotos} photos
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
                                    {editingPost ? "Edit Photos" : "Add Photos"}
                                </h2>

                                <p>
                                    Upload photos and add a title for your gallery entry.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeEditor}
                                disabled={saving}
                                aria-label="Close editor"
                            >
                                <X size={18} />
                            </button>
                        </header>

                        <form
                            className="gallery-manager-editor-body"
                            onSubmit={savePost}
                        >
                            <div className="gallery-manager-field">
                                <label htmlFor="gallery-manager-caption">
                                    Title
                                    <span>Optional</span>
                                </label>

                                <textarea
                                    id="gallery-manager-caption"
                                    value={postForm.caption}
                                    onChange={handleCaptionChange}
                                    placeholder="Enter a title for these photos..."
                                    rows={3}
                                    maxLength={500}
                                />

                                <span className="gallery-manager-character-count">
                                    {postForm.caption.length}/500
                                </span>
                            </div>

                            {editingPost?.images.length > 0 && (
                                <div className="gallery-manager-existing-images">
                                    <div className="gallery-manager-upload-section-heading">
                                        <strong>Current Photos</strong>
                                        <span>
                                            {editingPost.images.length} uploaded
                                        </span>
                                    </div>

                                    <div className="gallery-manager-upload-preview-grid">
                                        {editingPost.images.map((photo) => (
                                            <div
                                                className="gallery-manager-upload-preview"
                                                key={photo.id}
                                            >
                                                <img
                                                    src={photo.image}
                                                    alt="Current gallery photo"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="gallery-manager-upload-section-heading">
                                <strong>
                                    {editingPost ? "Add More Photos" : "Photos"}
                                </strong>

                                <span>
                                    {(editingPost?.images.length || 0) +
                                        imageFiles.length} / {MAX_IMAGES}
                                </span>
                            </div>

                            {imageFiles.length > 0 && (
                                <div className="gallery-manager-upload-preview-grid">
                                    {imageFiles.map((item, index) => (
                                        <div
                                            className="gallery-manager-upload-preview"
                                            key={`${item.file.name}-${index}`}
                                        >
                                            <img
                                                src={item.preview}
                                                alt={item.file.name}
                                            />

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removeSelectedImage(index)
                                                }
                                                aria-label={`Remove ${item.file.name}`}
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <input
                                type="file"
                                id="gallery-manager-files"
                                accept="image/jpeg,image/png,image/webp"
                                multiple
                                onChange={handleImageUpload}
                                hidden
                            />

                            <label
                                htmlFor="gallery-manager-files"
                                className="gallery-manager-upload-dropzone"
                            >
                                <div>
                                    <Upload size={21} />
                                </div>

                                <strong>Select photos</strong>

                                <span>
                                    JPG, PNG, WEBP · Maximum 5 MB per image
                                </span>

                                <small>
                                    You can upload up to {MAX_IMAGES} photos per entry.
                                </small>
                            </label>

                            {imageError && (
                                <p className="gallery-manager-form-error">
                                    {imageError}
                                </p>
                            )}

                            {formError && (
                                <p className="gallery-manager-form-error">
                                    {formError}
                                </p>
                            )}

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
                                    type="submit"
                                    className="gallery-manager-save"
                                    disabled={saving}
                                >
                                    {saving ? (
                                        <RefreshCw
                                            size={15}
                                            className="refreshing"
                                        />
                                    ) : (
                                        <>
                                            <Check size={15} />
                                            {editingPost
                                                ? "Save Changes"
                                                : "Publish Photos"}
                                        </>
                                    )}
                                </button>
                            </footer>
                        </form>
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
                        aria-label="Gallery photo preview"
                    >
                        <button
                            type="button"
                            className="gallery-manager-preview-close"
                            onClick={() => setPreviewPhoto(null)}
                            aria-label="Close preview"
                        >
                            <X size={20} />
                        </button>

                        <img
                            src={previewPhoto.image}
                            alt={previewPhoto.post.caption || "Gallery photo"}
                        />

                        <div className="gallery-manager-preview-details">
                            <h3>
                                {previewPhoto.post.caption.trim() || "Untitled"}
                            </h3>

                            <span>
                                {formatPublishedDate(previewPhoto.post.createdAt)}
                            </span>

                            <div className="gallery-manager-preview-actions">
                                <button
                                    type="button"
                                    onClick={() =>
                                        openEditor(previewPhoto.post)
                                    }
                                >
                                    <Pencil size={14} />
                                    Edit Upload
                                </button>

                                <button
                                    type="button"
                                    className="delete"
                                    onClick={() => {
                                        setConfirmDeletePost(previewPhoto.post);
                                        setPreviewPhoto(null);
                                    }}
                                >
                                    <Trash2 size={14} />
                                    Delete Upload
                                </button>
                            </div>
                        </div>
                    </section>
                </div>
            )}

            {confirmDeletePost && (
                <div
                    className="gallery-manager-confirm-overlay"
                    onClick={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            !deleting
                        ) {
                            setConfirmDeletePost(null);
                        }
                    }}
                >
                    <section
                        className="gallery-manager-confirm-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="gallery-manager-delete-title"
                    >
                        <div className="gallery-manager-confirm-icon">
                            <Trash2 size={21} />
                        </div>

                        <h2 id="gallery-manager-delete-title">
                            Delete this upload?
                        </h2>

                        <p>
                            This will permanently delete this upload and all{" "}
                            {confirmDeletePost.images.length} associated{" "}
                            {confirmDeletePost.images.length === 1
                                ? "photo"
                                : "photos"}.
                            This action cannot be undone.
                        </p>

                        <div className="gallery-manager-confirm-actions">
                            <button
                                type="button"
                                className="gallery-manager-cancel"
                                onClick={() => setConfirmDeletePost(null)}
                                disabled={deleting}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="gallery-manager-delete-button"
                                onClick={deletePost}
                                disabled={deleting}
                            >
                                {deleting ? (
                                    <RefreshCw
                                        size={14}
                                        className="refreshing"
                                    />
                                ) : (
                                    <Trash2 size={14} />
                                )}
                                Delete Upload
                            </button>
                        </div>
                    </section>
                </div>
            )}

            {feedback && (
                <div
                    className="gallery-manager-feedback-overlay"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            setFeedback(null);
                        }
                    }}
                >
                    <section
                        className="gallery-manager-feedback-modal"
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="gallery-manager-feedback-title"
                    >
                        <div className="gallery-manager-feedback-icon">
                            <Check size={22} />
                        </div>

                        <h2 id="gallery-manager-feedback-title">
                            {feedback.title}
                        </h2>

                        <p>{feedback.message}</p>

                        <button
                            type="button"
                            onClick={() => setFeedback(null)}
                        >
                            Done
                        </button>
                    </section>
                </div>
            )}
        </div>
    );
};

export default GalleryManagerPage;