
import { useCallback, useEffect, useMemo, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/GalleryManagerPage.css";
import {
    Plus,
    Search,
    Image as ImageIcon,
    X,
    Check,
    Eye,
    RefreshCw,
    Upload,
    LayoutGrid,
    Newspaper,
    UserRound,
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
        authorName: String(
            post.authorName ??
            post.ownerName ??
            post.createdByName ??
            "Chatabs"
        ),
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

const getInitials = (name) => {
    return String(name || "Chatabs")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join("")
        .toUpperCase() || "C";
};

const formatRelativeDate = (value) => {
    if (!value) return "Date unavailable";

    const date = new Date(String(value).replace(" ", "T"));

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    const difference = Math.max(0, Date.now() - date.getTime());
    const minutes = Math.floor(difference / 60000);
    const hours = Math.floor(difference / 3600000);
    const days = Math.floor(difference / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return date.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: date.getFullYear() !== new Date().getFullYear()
            ? "numeric"
            : undefined
    });
};

const formatFullDate = (value) => {
    if (!value) return "Date unavailable";

    const date = new Date(String(value).replace(" ", "T"));

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return date.toLocaleDateString("en-PH", {
        month: "long",
        day: "numeric",
        year: "numeric"
    });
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
    const [activeView, setActiveView] = useState("Gallery");
    const [searchQuery, setSearchQuery] = useState("");

    const [editorOpen, setEditorOpen] = useState(false);
    const [editingPost, setEditingPost] = useState(null);
    const [postForm, setPostForm] = useState(emptyForm);
    const [imageFiles, setImageFiles] = useState([]);

    const [previewPhoto, setPreviewPhoto] = useState(null);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [busyPostId, setBusyPostId] = useState(null);

    const [formError, setFormError] = useState("");
    const [imageError, setImageError] = useState("");
    const [pageError, setPageError] = useState("");
    const [notice, setNotice] = useState("");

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

    const filteredPosts = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return posts.filter((post) =>
            post.caption.toLowerCase().includes(query) ||
            post.authorName.toLowerCase().includes(query)
        );
    }, [posts, searchQuery]);

    const galleryPhotos = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return posts.flatMap((post) =>
            post.images.map((photo) => ({
                ...photo,
                post
            }))
        ).filter(({ post }) =>
            !query ||
            post.caption.toLowerCase().includes(query) ||
            post.authorName.toLowerCase().includes(query)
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
                `A post can contain up to ${MAX_IMAGES} photos.`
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
                    `${file.name} is not a supported image. Use JPG, PNG, or WEBP.`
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
            setImageError("A post must contain at least one photo.");
            return;
        }

        setSaving(true);
        setFormError("");
        setImageError("");
        setPageError("");
        setNotice("");

        try {
            const formData = new FormData();

            formData.set("caption", postForm.caption.trim());

            imageFiles.forEach(({ file }) => {
                formData.append("images", file);
            });

            const response = await fetch(
                editingPost
                    ? `${API_BASE_URL}/api/gallery/${editingPost.id}`
                    : `${API_BASE_URL}/api/gallery`,
                {
                    method: editingPost ? "PUT" : "POST",
                    credentials: "include",
                    body: formData
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to save the gallery post."
                );
            }

            setNotice(
                payload.message ||
                (
                    editingPost
                        ? "Gallery post updated successfully."
                        : "Gallery post created successfully."
                )
            );

            resetEditor();
            await loadPosts(true);
        } catch (error) {
            setFormError(
                error.message || "Unable to save the gallery post."
            );
        } finally {
            setSaving(false);
        }
    };

    const deletePost = async (post) => {
        const confirmed = window.confirm(
            `Delete this post and all ${post.images.length} of its photos? This cannot be undone.`
        );

        if (!confirmed) return;

        setBusyPostId(post.id);
        setPageError("");
        setNotice("");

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
                    payload.message || "Unable to delete this post."
                );
            }

            setPosts((current) =>
                current.filter((item) => item.id !== post.id)
            );

            setPreviewPhoto((current) =>
                current?.post?.id === post.id ? null : current
            );

            setNotice(
                payload.message || "Gallery post deleted successfully."
            );
        } catch (error) {
            setPageError(
                error.message || "Unable to delete gallery post."
            );
        } finally {
            setBusyPostId(null);
        }
    };

    const openPhotoPreview = (photo, post) => {
        setPreviewPhoto({
            ...photo,
            post
        });
    };

    const renderPhoto = (photo, post, className = "") => (
        <button
            type="button"
            className={`gallery-manager-image-button ${className}`}
            onClick={() => openPhotoPreview(photo, post)}
            aria-label={`Preview photo from ${post.authorName}`}
        >
            <img
                src={photo.image}
                alt={post.caption || "Chatabs gallery photo"}
                loading="lazy"
            />

            <span className="gallery-manager-image-zoom">
                <Eye size={16} />
            </span>
        </button>
    );

    const renderFeedPost = (post) => {
        const visibleImages = post.images.slice(0, 3);
        const remainingImages = post.images.length - 3;

        const collageClass =
            post.images.length === 1
                ? "gallery-manager-feed-collage--single"
                : post.images.length === 2
                    ? "gallery-manager-feed-collage--two"
                    : "gallery-manager-feed-collage--multiple";

        return (
            <article
                className="gallery-manager-feed-post"
                key={post.id}
            >
                <header className="gallery-manager-feed-header">
                    <div className="gallery-manager-owner-avatar">
                        {getInitials(post.authorName)}
                    </div>

                    <div className="gallery-manager-owner-info">
                        <strong>{post.authorName}</strong>
                        <span>
                            {formatRelativeDate(post.createdAt)}
                        </span>
                    </div>

                    <div className="gallery-manager-post-actions">
                        <button
                            type="button"
                            onClick={() => openEditor(post)}
                            disabled={busyPostId === post.id}
                            aria-label="Edit gallery post"
                            title="Edit post"
                        >
                            <Pencil size={15} />
                        </button>

                        <button
                            type="button"
                            className="delete"
                            onClick={() => deletePost(post)}
                            disabled={busyPostId === post.id}
                            aria-label="Delete gallery post"
                            title="Delete post"
                        >
                            <Trash2 size={15} />
                        </button>
                    </div>
                </header>

                {post.caption && (
                    <p className="gallery-manager-feed-caption">
                        {post.caption}
                    </p>
                )}

                <div
                    className={`gallery-manager-feed-collage ${collageClass}`}
                >
                    {visibleImages.map((photo, index) => (
                        <div
                            className={`gallery-manager-feed-image gallery-manager-feed-image-${index + 1}`}
                            key={photo.id}
                        >
                            {renderPhoto(photo, post)}

                            {index === 2 && remainingImages > 0 && (
                                <button
                                    type="button"
                                    className="gallery-manager-more-images"
                                    onClick={() =>
                                        openPhotoPreview(photo, post)
                                    }
                                >
                                    +{remainingImages}
                                </button>
                            )}
                        </div>
                    ))}
                </div>

                <footer className="gallery-manager-feed-footer">
                    <span>
                        {formatFullDate(post.createdAt)}
                    </span>

                    <span>
                        {post.images.length}{" "}
                        {post.images.length === 1 ? "photo" : "photos"}
                    </span>
                </footer>
            </article>
        );
    };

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
                                Manage the photos and updates shared on your website.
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
                                Create Post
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
                                onClick={() => loadPosts(true)}
                                disabled={refreshing}
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    <section className="gallery-manager-navigation">
                        <div className="gallery-manager-tabs">
                            <button
                                type="button"
                                className={
                                    activeView === "Gallery" ? "active" : ""
                                }
                                onClick={() => setActiveView("Gallery")}
                            >
                                <LayoutGrid size={16} />
                                Gallery
                                <span>{totalPhotos}</span>
                            </button>

                            <button
                                type="button"
                                className={
                                    activeView === "Feed" ? "active" : ""
                                }
                                onClick={() => setActiveView("Feed")}
                            >
                                <Newspaper size={16} />
                                Feed
                                <span>{posts.length}</span>
                            </button>
                        </div>

                        <label className="gallery-manager-search">
                            <Search size={16} />

                            <input
                                type="text"
                                placeholder={
                                    activeView === "Feed"
                                        ? "Search posts..."
                                        : "Search photos..."
                                }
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
                            <RefreshCw size={23} />
                            <strong>Loading gallery...</strong>
                        </div>
                    ) : activeView === "Gallery" ? (
                        galleryPhotos.length > 0 ? (
                            <section className="gallery-manager-photo-grid">
                                {galleryPhotos.map(({ post, ...photo }) => (
                                    <article
                                        className="gallery-manager-photo-card"
                                        key={`${post.id}-${photo.id}`}
                                    >
                                        {renderPhoto(photo, post)}

                                        <div className="gallery-manager-photo-card-info">
                                            <div className="gallery-manager-photo-card-owner">
                                                <div className="gallery-manager-owner-avatar small">
                                                    {getInitials(post.authorName)}
                                                </div>

                                                <div>
                                                    <strong>{post.authorName}</strong>
                                                    <span>
                                                        {formatRelativeDate(post.createdAt)}
                                                    </span>
                                                </div>
                                            </div>

                                            {post.caption && (
                                                <p>{post.caption}</p>
                                            )}
                                        </div>
                                    </article>
                                ))}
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
                                        : "Create your first post to add photos to the gallery."}
                                </p>

                                {!searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => openEditor()}
                                    >
                                        <Plus size={15} />
                                        Create your first post
                                    </button>
                                )}
                            </div>
                        )
                    ) : filteredPosts.length > 0 ? (
                        <section className="gallery-manager-feed">
                            {filteredPosts.map(renderFeedPost)}
                        </section>
                    ) : (
                        <div className="gallery-manager-empty">
                            <div className="gallery-manager-empty-icon">
                                <Newspaper size={26} />
                            </div>

                            <strong>
                                {searchQuery
                                    ? "No matching posts"
                                    : "No posts yet"}
                            </strong>

                            <p>
                                {searchQuery
                                    ? "Try another search term."
                                    : "Posts created in the gallery will appear here."}
                            </p>

                            {!searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => openEditor()}
                                >
                                    <Plus size={15} />
                                    Create your first post
                                </button>
                            )}
                        </div>
                    )}

                    {!loading && (
                        <div className="gallery-manager-footer">
                            {activeView === "Gallery"
                                ? `Showing ${galleryPhotos.length} of ${totalPhotos} photos`
                                : `Showing ${filteredPosts.length} of ${posts.length} posts`}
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
                                    {editingPost ? "Edit Post" : "Create Post"}
                                </h2>

                                <p>
                                    Add photos to your website gallery.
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

                        <form
                            className="gallery-manager-editor-body"
                            onSubmit={savePost}
                        >
                            <div className="gallery-manager-editor-owner">
                                <div className="gallery-manager-owner-avatar">
                                    <UserRound size={18} />
                                </div>

                                <div>
                                    <strong>Gallery Post</strong>
                                    <span>
                                        Your upload will appear in Gallery and Feed.
                                    </span>
                                </div>
                            </div>

                            <div className="gallery-manager-field">
                                <label htmlFor="gallery-manager-caption">
                                    Caption
                                    <span>Optional</span>
                                </label>

                                <textarea
                                    id="gallery-manager-caption"
                                    value={postForm.caption}
                                    onChange={handleCaptionChange}
                                    placeholder="Write something about these photos..."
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
                                    You can upload up to {MAX_IMAGES} photos per post.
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
                                                : "Create Post"}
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
                            <div className="gallery-manager-preview-owner">
                                <div className="gallery-manager-owner-avatar">
                                    {getInitials(previewPhoto.post.authorName)}
                                </div>

                                <div>
                                    <strong>
                                        {previewPhoto.post.authorName}
                                    </strong>

                                    <span>
                                        {formatFullDate(previewPhoto.post.createdAt)}
                                    </span>
                                </div>
                            </div>

                            {previewPhoto.post.caption && (
                                <p>{previewPhoto.post.caption}</p>
                            )}

                            <button
                                type="button"
                                onClick={() => {
                                    const post = previewPhoto.post;
                                    openEditor(post);
                                }}
                            >
                                <Pencil size={14} />
                                Edit Post
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};

export default GalleryManagerPage;
