
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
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
    Trash2,
    AlertCircle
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
    const [viewMode, setViewMode] = useState("uploads");

    const [editorOpen, setEditorOpen] = useState(false);
    const [editingPost, setEditingPost] = useState(null);
    const [postForm, setPostForm] = useState(emptyForm);
    const [imageFiles, setImageFiles] = useState([]);

    const [previewPhoto, setPreviewPhoto] = useState(null);
    const [confirmDeletePost, setConfirmDeletePost] = useState(null);
    const [confirmDeletePhoto, setConfirmDeletePhoto] = useState(null);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [deletingPhoto, setDeletingPhoto] = useState(false);
    const [busyPostId, setBusyPostId] = useState(null);

    const [formError, setFormError] = useState("");
    const [imageError, setImageError] = useState("");
    const [pageError, setPageError] = useState("");

    const [feedback, setFeedback] = useState(null);

    const dialogRef = useRef(null);
    const fileInputRef = useRef(null);
    const previousDialogRef = useRef(null);
    const previouslyFocusedElementRef = useRef(null);
    const savingRef = useRef(saving);
    const deletingRef = useRef(deleting);
    const deletingPhotoRef = useRef(deletingPhoto);

    const editorTitleId = useId();
    const editorDescriptionId = useId();
    const previewTitleId = useId();
    const previewDescriptionId = useId();
    const deleteTitleId = useId();
    const deleteDescriptionId = useId();
    const deletePhotoTitleId = useId();
    const deletePhotoDescriptionId = useId();
    const feedbackTitleId = useId();

    savingRef.current = saving;
    deletingRef.current = deleting;
    deletingPhotoRef.current = deletingPhoto;

    const activeDialog = editorOpen
        ? "editor"
        : previewPhoto
            ? "preview"
            : confirmDeletePhoto
                ? "deletePhoto"
                : confirmDeletePost
                    ? "delete"
                    : feedback
                        ? "feedback"
                        : null;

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

    useEffect(() => {
        if (!activeDialog) {
            if (previousDialogRef.current) {
                previousDialogRef.current = null;

                const previouslyFocused = previouslyFocusedElementRef.current;

                if (previouslyFocused?.isConnected) {
                    previouslyFocused.focus();
                }

                previouslyFocusedElementRef.current = null;
            }

            return;
        }

        if (!previousDialogRef.current) {
            previouslyFocusedElementRef.current = document.activeElement;
        }

        previousDialogRef.current = activeDialog;

        const dialog = dialogRef.current;

        if (!dialog) return;

        const initialFocus =
            dialog.querySelector("[data-autofocus]") ||
            dialog.querySelector(
                "button:not(:disabled), input:not(:disabled), textarea:not(:disabled)"
            );

        initialFocus?.focus();

        const handleDialogKeyDown = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();

                if (activeDialog === "editor" && !savingRef.current) {
                    setEditorOpen(false);
                    setEditingPost(null);
                    setPostForm(emptyForm);
                    setImageFiles([]);
                    setFormError("");
                    setImageError("");
                }

                if (activeDialog === "preview") {
                    setPreviewPhoto(null);
                }

                if (
                    activeDialog === "deletePhoto" &&
                    !deletingPhotoRef.current
                ) {
                    setConfirmDeletePhoto(null);
                }

                if (activeDialog === "delete" && !deletingRef.current) {
                    setConfirmDeletePost(null);
                }

                if (activeDialog === "feedback") {
                    setFeedback(null);
                }

                return;
            }

            if (event.key !== "Tab") return;

            const focusableElements = Array.from(
                dialog.querySelectorAll(
                    'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
                )
            ).filter(
                (element) =>
                    element.getClientRects().length > 0 &&
                    element.getAttribute("aria-hidden") !== "true"
            );

            if (focusableElements.length === 0) {
                event.preventDefault();
                dialog.focus();
                return;
            }

            const firstElement = focusableElements[0];
            const lastElement =
                focusableElements[focusableElements.length - 1];

            if (
                event.shiftKey &&
                (
                    document.activeElement === firstElement ||
                    !dialog.contains(document.activeElement)
                )
            ) {
                event.preventDefault();
                lastElement.focus();
            } else if (
                !event.shiftKey &&
                (
                    document.activeElement === lastElement ||
                    !dialog.contains(document.activeElement)
                )
            ) {
                event.preventDefault();
                firstElement.focus();
            }
        };

        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", handleDialogKeyDown);

        return () => {
            document.removeEventListener("keydown", handleDialogKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [activeDialog]);

    const totalPhotos = useMemo(
        () =>
            posts.reduce(
                (total, post) => total + post.images.length,
                0
            ),
        [posts]
    );

    const visiblePosts = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return posts.filter(
            (post) => !query || post.caption.toLowerCase().includes(query)
        );
    }, [posts, searchQuery]);

    const galleryPhotos = useMemo(
        () =>
            visiblePosts.flatMap((post) =>
                post.images.map((photo) => ({
                    ...photo,
                    post
                }))
            ),
        [visiblePosts]
    );

    const showingUploads = viewMode === "uploads";
    const immersivePreview = viewMode === "photos";

    const previewItems = useMemo(() => {
        if (!previewPhoto) return [];

        if (immersivePreview) {
            return galleryPhotos;
        }

        const currentPost = posts.find(
            (post) => post.id === previewPhoto.post?.id
        );

        if (!currentPost) {
            return [{
                ...previewPhoto,
                post: previewPhoto.post
            }];
        }

        return currentPost.images.map((photo) => ({
            ...photo,
            post: currentPost
        }));
    }, [previewPhoto, immersivePreview, galleryPhotos, posts]);

    const previewIndex = useMemo(
        () =>
            previewItems.findIndex(
                (item) =>
                    item.id === previewPhoto?.id &&
                    item.post?.id === previewPhoto?.post?.id
            ),
        [previewItems, previewPhoto]
    );

    const previewPhotoIndexInUpload = useMemo(() => {
        if (!previewPhoto?.post?.images) return -1;

        return previewPhoto.post.images.findIndex(
            (photo) => photo.id === previewPhoto.id
        );
    }, [previewPhoto]);

    const previewPhotoCountInUpload =
        previewPhoto?.post?.images?.length || 0;

    const isFirstPhotoInUpload = previewPhotoIndexInUpload === 0;

    const hasResults = showingUploads
        ? visiblePosts.length > 0
        : galleryPhotos.length > 0;

    const uploadCount =
        (editingPost?.images.length || 0) + imageFiles.length;

    const navigatePreview = (direction) => {
        if (previewItems.length < 2 || previewIndex < 0) return;

        const nextIndex =
            (previewIndex + direction + previewItems.length) %
            previewItems.length;

        setPreviewPhoto(previewItems[nextIndex]);
    };

    useEffect(() => {
        if (!previewPhoto || previewItems.length < 2) return;

        const handlePreviewNavigation = (event) => {
            if (
                event.key !== "ArrowLeft" &&
                event.key !== "ArrowRight"
            ) {
                return;
            }

            if (event.altKey || event.ctrlKey || event.metaKey) return;

            const target = event.target;

            if (
                target instanceof HTMLElement &&
                (
                    target.isContentEditable ||
                    target.matches("input, textarea, select")
                )
            ) {
                return;
            }

            event.preventDefault();

            const currentIndex = previewItems.findIndex(
                (item) =>
                    item.id === previewPhoto.id &&
                    item.post?.id === previewPhoto.post?.id
            );

            if (currentIndex < 0) return;

            const direction = event.key === "ArrowRight" ? 1 : -1;

            const nextIndex =
                (currentIndex + direction + previewItems.length) %
                previewItems.length;

            setPreviewPhoto(previewItems[nextIndex]);
        };

        document.addEventListener("keydown", handlePreviewNavigation);

        return () => {
            document.removeEventListener("keydown", handlePreviewNavigation);
        };
    }, [previewPhoto, previewItems]);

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
        setPreviewPhoto(null);
        setConfirmDeletePhoto(null);
        setConfirmDeletePost(null);
        setEditorOpen(true);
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
                `A gallery entry can contain a maximum of ${MAX_IMAGES} photos.`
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

        if (uploadCount > MAX_IMAGES) {
            setImageError(
                `A gallery entry can contain a maximum of ${MAX_IMAGES} photos.`
            );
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
                message: "The gallery upload and all its associated photos have been deleted."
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

    const deletePhoto = async () => {
        if (!confirmDeletePhoto) return;

        const { photo, post } = confirmDeletePhoto;

        setDeletingPhoto(true);
        setBusyPostId(post.id);
        setPageError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/gallery/${post.id}/images/${photo.id}`,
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

            setPosts((current) =>
                current
                    .map((item) =>
                        item.id === post.id
                            ? {
                                ...item,
                                images: item.images.filter(
                                    (image) => image.id !== photo.id
                                )
                            }
                            : item
                    )
                    .filter((item) => item.images.length > 0)
            );

            setPreviewPhoto((current) =>
                current?.post?.id === post.id &&
                current?.id === photo.id
                    ? null
                    : current
            );

            setConfirmDeletePhoto(null);

            setFeedback({
                title: "Photo deleted",
                message: "The selected photo has been removed without deleting the other photos in its upload."
            });
        } catch (error) {
            setPageError(
                error.message || "Unable to delete the selected photo."
            );
            setConfirmDeletePhoto(null);
        } finally {
            setDeletingPhoto(false);
            setBusyPostId(null);
        }
    };

    const openPhotoPreview = (photo, post) => {
        setPreviewPhoto({
            ...photo,
            post
        });
    };

    const renderActions = (post, postTitle, photo = null) => (
        <div className="gallery-manager-photo-actions">
            <button
                type="button"
                onClick={() => openEditor(post)}
                disabled={busyPostId === post.id}
                aria-label={`Edit ${postTitle}`}
                title="Edit upload"
            >
                <Pencil size={15} aria-hidden="true" />
            </button>

            <button
                type="button"
                className="delete"
                onClick={() => {
                    if (photo) {
                        setConfirmDeletePhoto({ photo, post });
                    } else {
                        setConfirmDeletePost(post);
                    }
                }}
                disabled={busyPostId === post.id}
                aria-label={
                    photo
                        ? `Delete this photo from ${postTitle}`
                        : `Delete ${postTitle} and all its photos`
                }
                title={photo ? "Delete this photo" : "Delete entire upload"}
            >
                <Trash2 size={15} aria-hidden="true" />
            </button>
        </div>
    );

    const renderUpload = (post) => {
        const postTitle = post.caption.trim() || "Untitled upload";
        const covers = post.images.slice(0, 3);
        const extraCount = post.images.length - covers.length;

        return (
            <article
                className="gallery-manager-album-card"
                key={post.id}
                aria-label={`Gallery upload: ${postTitle}`}
            >
                <div
                    className={`gallery-manager-album-cover count-${covers.length}`}
                >
                    {covers.map((photo, index) => (
                        <button
                            type="button"
                            className="gallery-manager-image-button"
                            key={photo.id}
                            onClick={() => openPhotoPreview(photo, post)}
                            aria-label={`Preview photo ${index + 1} of ${postTitle}`}
                            aria-haspopup="dialog"
                        >
                            <img
                                src={photo.image}
                                alt=""
                                loading="lazy"
                                decoding="async"
                            />

                            {index === 2 && extraCount > 0 && (
                                <span className="gallery-manager-album-more">
                                    +{extraCount}
                                </span>
                            )}
                        </button>
                    ))}

                    {covers.length === 0 && (
                        <ImageIcon size={28} aria-hidden="true" />
                    )}
                </div>

                <div className="gallery-manager-album-info">
                    <div className="gallery-manager-photo-info">
                        <h3>{postTitle}</h3>

                        <span>{formatPublishedDate(post.createdAt)}</span>

                        <span>
                            {post.images.length}{" "}
                            {post.images.length === 1 ? "photo" : "photos"}
                        </span>
                    </div>

                    {renderActions(post, postTitle)}
                </div>
            </article>
        );
    };

    const renderPhoto = (photo, post) => {
        const postTitle = post.caption.trim() || "Untitled upload";

        return (
            <article
                className="gallery-manager-photo-card"
                key={`${post.id}-${photo.id}`}
                aria-label={`Gallery photo from ${postTitle}`}
            >
                <div className="gallery-manager-photo-media">
                    <button
                        type="button"
                        className="gallery-manager-image-button"
                        onClick={() => openPhotoPreview(photo, post)}
                        aria-label={`Preview photo from ${postTitle}`}
                        aria-haspopup="dialog"
                    >
                        <img
                            src={photo.image}
                            alt={post.caption || "Chatabs gallery photo"}
                            loading="lazy"
                            decoding="async"
                        />
                    </button>

                    {renderActions(post, postTitle, photo)}
                </div>
            </article>
        );
    };

    return (
        <div className="gallery-manager-page">
            <InventoryBar activePage="Gallery" />

            <main className="gallery-manager-main">
                <div
                    className="gallery-manager-container"
                    aria-busy={loading}
                >
                    <header className="gallery-manager-header">
                        <div className="gallery-manager-heading-content">
                            <div
                                className="gallery-manager-breadcrumb"
                                aria-label="Breadcrumb"
                            >
                                <span>Website Content</span>
                                <span aria-hidden="true">/</span>
                                <span aria-current="page">Gallery</span>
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
                                title="Refresh gallery"
                            >
                                <RefreshCw
                                    size={16}
                                    className={refreshing ? "refreshing" : ""}
                                    aria-hidden="true"
                                />
                            </button>

                            <button
                                type="button"
                                className="gallery-manager-add-button"
                                onClick={() => openEditor()}
                            >
                                <Plus size={17} aria-hidden="true" />
                                Add Photos
                            </button>
                        </div>
                    </header>

                    {pageError && (
                        <div
                            className="gallery-manager-error"
                            role="alert"
                        >
                            <AlertCircle size={17} aria-hidden="true" />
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

                    <section
                        className="gallery-manager-toolbar"
                        aria-label="Gallery controls"
                    >
                        <div
                            className="gallery-manager-view-toggle"
                            role="group"
                            aria-label="Gallery view"
                        >
                            <button
                                type="button"
                                aria-pressed={showingUploads}
                                onClick={() => setViewMode("uploads")}
                            >
                                Uploads
                            </button>

                            <button
                                type="button"
                                aria-pressed={!showingUploads}
                                onClick={() => setViewMode("photos")}
                            >
                                All photos
                            </button>
                        </div>

                        <label className="gallery-manager-search">
                            <Search size={16} aria-hidden="true" />

                            <input
                                type="search"
                                placeholder="Search gallery titles..."
                                aria-label="Search gallery titles"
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
                                    title="Clear search"
                                >
                                    <X size={14} aria-hidden="true" />
                                </button>
                            )}
                        </label>
                    </section>

                    {loading ? (
                        <div
                            className="gallery-manager-empty gallery-manager-loading"
                            role="status"
                            aria-live="polite"
                        >
                            <RefreshCw
                                size={23}
                                className="refreshing"
                                aria-hidden="true"
                            />

                            <strong>Loading gallery...</strong>
                            <p>Your published photos will appear here.</p>
                        </div>
                    ) : hasResults ? (
                        showingUploads ? (
                            <section
                                className="gallery-manager-album-grid"
                                aria-label="Gallery uploads"
                            >
                                {visiblePosts.map(renderUpload)}
                            </section>
                        ) : (
                            <section
                                className="gallery-manager-photo-grid"
                                aria-label="Gallery photos grouped by upload"
                            >
                                {visiblePosts
                                    .filter((post) => post.images.length > 0)
                                    .map((post, index) => {
                                        const postTitle =
                                            post.caption.trim() || "Untitled upload";

                                        return (
                                            <Fragment key={post.id}>
                                                <div
                                                    className="gallery-manager-upload-section-heading"
                                                    style={{
                                                        gridColumn: "1 / -1",
                                                        margin: index === 0
                                                            ? "4px 0 0"
                                                            : "24px 0 0",
                                                        padding: "0 2px 12px",
                                                        borderBottom: "1px solid var(--line)"
                                                    }}
                                                >
                                                    <div>
                                                        <strong
                                                            style={{
                                                                display: "block",
                                                                color: "var(--ink)",
                                                                fontSize: "16px",
                                                                fontWeight: 500
                                                            }}
                                                        >
                                                            {postTitle}
                                                        </strong>

                                                        <p>
                                                            {formatPublishedDate(post.createdAt)}
                                                        </p>
                                                    </div>

                                                    <span>
                                                        {post.images.length}{" "}
                                                        {post.images.length === 1
                                                            ? "photo"
                                                            : "photos"}
                                                    </span>
                                                </div>

                                                {post.images.map((photo) =>
                                                    renderPhoto(photo, post)
                                                )}
                                            </Fragment>
                                        );
                                    })}
                            </section>
                        )
                    ) : (
                        <div className="gallery-manager-empty">
                            <div className="gallery-manager-empty-icon">
                                <ImageIcon size={25} aria-hidden="true" />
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
                                    <Plus size={15} aria-hidden="true" />
                                    Add Photos
                                </button>
                            )}
                        </div>
                    )}

                    {!loading && hasResults && (
                        <div
                            className="gallery-manager-footer"
                            role="status"
                            aria-live="polite"
                        >
                            {showingUploads
                                ? `Showing ${visiblePosts.length} of ${posts.length} ${posts.length === 1 ? "upload" : "uploads"}`
                                : `Showing ${galleryPhotos.length} of ${totalPhotos} ${totalPhotos === 1 ? "photo" : "photos"}`}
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
                        ref={dialogRef}
                        tabIndex={-1}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={editorTitleId}
                        aria-describedby={editorDescriptionId}
                    >
                        <header className="gallery-manager-modal-header">
                            <div>
                                <span className="gallery-manager-modal-eyebrow">
                                    GALLERY MANAGEMENT
                                </span>

                                <h2 id={editorTitleId}>
                                    {editingPost ? "Edit Photos" : "Add Photos"}
                                </h2>

                                <p id={editorDescriptionId}>
                                    Upload photos and add a title for your gallery entry.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeEditor}
                                disabled={saving}
                                aria-label="Close editor"
                                data-autofocus
                            >
                                <X size={18} aria-hidden="true" />
                            </button>
                        </header>

                        <form
                            className="gallery-manager-editor-body"
                            onSubmit={savePost}
                            aria-busy={saving}
                        >
                            <div className="gallery-manager-field">
                                <label htmlFor="gallery-manager-caption">
                                    <span>Title</span>
                                    <span className="gallery-manager-optional">
                                        Optional
                                    </span>
                                </label>

                                <textarea
                                    id="gallery-manager-caption"
                                    value={postForm.caption}
                                    onChange={handleCaptionChange}
                                    placeholder="Enter a title for these photos..."
                                    rows={3}
                                    maxLength={500}
                                    aria-describedby="gallery-manager-caption-help gallery-manager-character-count"
                                    data-autofocus
                                />

                                <div className="gallery-manager-field-meta">
                                    <span id="gallery-manager-caption-help">
                                        This title appears with the photos on your website.
                                    </span>

                                    <span
                                        className="gallery-manager-character-count"
                                        id="gallery-manager-character-count"
                                    >
                                        {postForm.caption.length}/500
                                    </span>
                                </div>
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
                                        {editingPost.images.map((photo, index) => (
                                            <div
                                                className="gallery-manager-upload-preview"
                                                key={photo.id}
                                            >
                                                <img
                                                    src={photo.image}
                                                    alt={`Current gallery photo ${index + 1}`}
                                                />

                                                <span className="gallery-manager-existing-marker">
                                                    Current
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="gallery-manager-upload-section-heading">
                                <div>
                                    <strong>
                                        {editingPost ? "Add More Photos" : "Photos"}
                                    </strong>

                                    <p>
                                        Choose the images you want to include in this entry.
                                    </p>
                                </div>

                                <span
                                    className="gallery-manager-upload-count"
                                    aria-live="polite"
                                >
                                    {uploadCount} / {MAX_IMAGES}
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
                                                alt={`Selected image: ${item.file.name}`}
                                            />

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removeSelectedImage(index)
                                                }
                                                aria-label={`Remove ${item.file.name}`}
                                                title="Remove image"
                                            >
                                                <X size={14} aria-hidden="true" />
                                            </button>

                                            <span className="gallery-manager-new-marker">
                                                New
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <input
                                type="file"
                                id="gallery-manager-files"
                                ref={fileInputRef}
                                accept="image/jpeg,image/png,image/webp"
                                multiple
                                onChange={handleImageUpload}
                                aria-label="Select gallery photos"
                                aria-invalid={Boolean(imageError)}
                                aria-describedby={
                                    imageError
                                        ? "gallery-manager-upload-help gallery-manager-image-error"
                                        : "gallery-manager-upload-help"
                                }
                                disabled={saving || uploadCount >= MAX_IMAGES}
                                hidden
                            />

                            <button
                                type="button"
                                className="gallery-manager-upload-dropzone"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={saving || uploadCount >= MAX_IMAGES}
                                aria-describedby="gallery-manager-upload-help"
                            >
                                <span className="gallery-manager-upload-icon">
                                    <Upload size={20} aria-hidden="true" />
                                </span>

                                <strong>
                                    {uploadCount >= MAX_IMAGES
                                        ? "Maximum photo limit reached"
                                        : "Select photos"}
                                </strong>

                                <span>
                                    JPG, PNG, WEBP · Maximum 5 MB per image
                                </span>

                                <small id="gallery-manager-upload-help">
                                    {MAX_IMAGES - uploadCount}{" "}
                                    {MAX_IMAGES - uploadCount === 1
                                        ? "photo slot"
                                        : "photo slots"}{" "}
                                    remaining
                                </small>
                            </button>

                            {imageError && (
                                <div
                                    className="gallery-manager-form-error"
                                    id="gallery-manager-image-error"
                                    role="alert"
                                >
                                    <AlertCircle size={15} aria-hidden="true" />
                                    <span>{imageError}</span>
                                </div>
                            )}

                            {formError && (
                                <div
                                    className="gallery-manager-form-error"
                                    role="alert"
                                >
                                    <AlertCircle size={15} aria-hidden="true" />
                                    <span>{formError}</span>
                                </div>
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
                                        <>
                                            <RefreshCw
                                                size={15}
                                                className="refreshing"
                                                aria-hidden="true"
                                            />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            <Check size={15} aria-hidden="true" />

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
                    className={`gallery-manager-preview-overlay ${immersivePreview ? "gallery-manager-preview-overlay--immersive" : ""}`}
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            setPreviewPhoto(null);
                        }
                    }}
                >
                    <section
                        className={`gallery-manager-preview-modal ${immersivePreview ? "gallery-manager-preview-modal--immersive" : ""}`}
                        ref={dialogRef}
                        tabIndex={-1}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={previewTitleId}
                        aria-describedby={previewDescriptionId}
                        style={immersivePreview ? {
                            display: "block",
                            width: "fit-content",
                            height: "fit-content",
                            maxWidth: "92vw",
                            maxHeight: "88vh",
                            overflow: "visible",
                            border: 0,
                            borderRadius: 16,
                            background: "transparent",
                            boxShadow: "none"
                        } : undefined}
                    >
                        <button
                            type="button"
                            className="gallery-manager-preview-close"
                            onClick={() => setPreviewPhoto(null)}
                            aria-label="Close preview"
                            data-autofocus
                        >
                            <X size={20} aria-hidden="true" />
                        </button>

                        {immersivePreview ? (
                            <div
                                className="gallery-manager-preview-immersive"
                                style={{
                                    display: "flex",
                                    position: "relative",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    width: "fit-content",
                                    height: "fit-content",
                                    minHeight: 0,
                                    maxWidth: "92vw",
                                    maxHeight: "88vh",
                                    overflow: "hidden",
                                    borderRadius: 16,
                                    background: "transparent"
                                }}
                            >
                                <img
                                    src={previewPhoto.image}
                                    alt={previewPhoto.post.caption || "Gallery photo"}
                                    style={{
                                        display: "block",
                                        width: "auto",
                                        height: "auto",
                                        maxWidth: "92vw",
                                        maxHeight: "88vh",
                                        objectFit: "contain",
                                        borderRadius: 16
                                    }}
                                />

                                <div
                                    className="gallery-manager-preview-gradient"
                                    aria-hidden="true"
                                />

                                <div className="gallery-manager-preview-immersive-info">
                                    <div className="gallery-manager-preview-immersive-meta">
                                        <span>
                                            {isFirstPhotoInUpload
                                                ? "GALLERY COLLECTION"
                                                : "ADDITIONAL PHOTO"}
                                        </span>

                                        <span>
                                            {String(previewPhotoIndexInUpload + 1).padStart(2, "0")}
                                            {" / "}
                                            {String(previewPhotoCountInUpload).padStart(2, "0")}
                                        </span>
                                    </div>

                                    {isFirstPhotoInUpload && (
                                        <h2 id={previewTitleId}>
                                            {previewPhoto.post.caption.trim() || "Untitled"}
                                        </h2>
                                    )}

                                    <div
                                        className="gallery-manager-preview-immersive-footer"
                                        id={previewDescriptionId}
                                    >
                                        {isFirstPhotoInUpload ? (
                                            <span>
                                                {formatPublishedDate(previewPhoto.post.createdAt)}
                                            </span>
                                        ) : (
                                            <span>
                                                More photos from this collection
                                            </span>
                                        )}

                                        {previewItems.length > 1 && (
                                            <span className="gallery-manager-preview-keyboard-hint">
                                                Use ← and → to browse
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="gallery-manager-preview-image">
                                    <img
                                        src={previewPhoto.image}
                                        alt={previewPhoto.post.caption || "Gallery photo"}
                                    />
                                </div>

                                <div className="gallery-manager-preview-details">
                                    <div className="gallery-manager-preview-heading">
                                        <div>
                                            <span className="gallery-manager-modal-eyebrow">
                                                GALLERY PHOTO
                                            </span>

                                            <h2 id={previewTitleId}>
                                                {previewPhoto.post.caption.trim() || "Untitled"}
                                            </h2>

                                            <span
                                                className="gallery-manager-preview-date"
                                                id={previewDescriptionId}
                                            >
                                                {formatPublishedDate(previewPhoto.post.createdAt)}
                                            </span>
                                        </div>

                                        {previewPhoto.post.images.length > 1 && (
                                            <div className="gallery-manager-preview-thumbnails">
                                                {previewPhoto.post.images.map((photo, index) => (
                                                    <button
                                                        type="button"
                                                        key={photo.id}
                                                        onClick={() =>
                                                            openPhotoPreview(photo, previewPhoto.post)
                                                        }
                                                        aria-label={`Show photo ${index + 1}`}
                                                        aria-pressed={photo.id === previewPhoto.id}
                                                    >
                                                        <img src={photo.image} alt="" />
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="gallery-manager-preview-actions">
                                        <button
                                            type="button"
                                            className="gallery-manager-preview-edit"
                                            onClick={() => openEditor(previewPhoto.post)}
                                        >
                                            <Pencil size={14} aria-hidden="true" />
                                            Edit Upload
                                        </button>

                                        <button
                                            type="button"
                                            className="gallery-manager-preview-delete"
                                            onClick={() => {
                                                const selected = {
                                                    photo: previewPhoto,
                                                    post: previewPhoto.post
                                                };

                                                setPreviewPhoto(null);
                                                setConfirmDeletePhoto(selected);
                                            }}
                                        >
                                            <Trash2 size={14} aria-hidden="true" />
                                            Delete Photo
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </section>
                </div>
            )}

            {confirmDeletePhoto && (
                <div
                    className="gallery-manager-confirm-overlay"
                    onClick={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            !deletingPhoto
                        ) {
                            setConfirmDeletePhoto(null);
                        }
                    }}
                >
                    <section
                        className="gallery-manager-confirm-modal"
                        ref={dialogRef}
                        tabIndex={-1}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={deletePhotoTitleId}
                        aria-describedby={deletePhotoDescriptionId}
                    >
                        <div className="gallery-manager-confirm-icon">
                            <Trash2 size={20} aria-hidden="true" />
                        </div>

                        <h2 id={deletePhotoTitleId}>
                            Delete this photo?
                        </h2>

                        <p id={deletePhotoDescriptionId}>
                            This will remove only the selected photo. Other
                            photos in this upload will remain.
                        </p>

                        <div className="gallery-manager-confirm-actions">
                            <button
                                type="button"
                                className="gallery-manager-cancel"
                                onClick={() => setConfirmDeletePhoto(null)}
                                disabled={deletingPhoto}
                                data-autofocus
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="gallery-manager-delete-button"
                                onClick={deletePhoto}
                                disabled={deletingPhoto}
                            >
                                {deletingPhoto ? (
                                    <>
                                        <RefreshCw
                                            size={14}
                                            className="refreshing"
                                            aria-hidden="true"
                                        />
                                        Deleting...
                                    </>
                                ) : (
                                    <>
                                        <Trash2 size={14} aria-hidden="true" />
                                        Delete Photo
                                    </>
                                )}
                            </button>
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
                        ref={dialogRef}
                        tabIndex={-1}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={deleteTitleId}
                        aria-describedby={deleteDescriptionId}
                    >
                        <div className="gallery-manager-confirm-icon">
                            <Trash2 size={20} aria-hidden="true" />
                        </div>

                        <h2 id={deleteTitleId}>
                            Delete this upload?
                        </h2>

                        <p id={deleteDescriptionId}>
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
                                data-autofocus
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
                                    <>
                                        <RefreshCw
                                            size={14}
                                            className="refreshing"
                                            aria-hidden="true"
                                        />
                                        Deleting...
                                    </>
                                ) : (
                                    <>
                                        <Trash2 size={14} aria-hidden="true" />
                                        Delete Upload
                                    </>
                                )}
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
                        ref={dialogRef}
                        tabIndex={-1}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby={feedbackTitleId}
                    >
                        <div className="gallery-manager-feedback-icon">
                            <Check size={21} aria-hidden="true" />
                        </div>

                        <h2 id={feedbackTitleId}>
                            {feedback.title}
                        </h2>

                        <p>{feedback.message}</p>

                        <button
                            type="button"
                            onClick={() => setFeedback(null)}
                            data-autofocus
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
