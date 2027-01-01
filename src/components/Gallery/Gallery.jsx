
import { useEffect, useMemo, useState } from "react";
import "./Gallery.css";

const API_BASE_URL = (
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`
).replace(/\/+$/, "");

const FEATURED_GALLERY_SIZE = 10;
const STANDARD_PHOTO_SLOTS = 4;

const formatImageUrl = (path) => {
    if (!path) return "";

    const imagePath = String(path).trim();

    if (
        imagePath.startsWith("http://") ||
        imagePath.startsWith("https://") ||
        imagePath.startsWith("data:") ||
        imagePath.startsWith("blob:")
    ) {
        return imagePath;
    }

    return `${API_BASE_URL}/${imagePath.replace(/^\/+/, "")}`;
};

const getValidDate = (value) => {
    if (!value) return null;

    const date = new Date(String(value).replace(" ", "T"));

    return Number.isNaN(date.getTime()) ? null : date;
};

const formatCapturedDate = (value) => {
    const date = getValidDate(value);

    if (!date) return "Date unavailable";

    return date.toLocaleDateString("en-PH", {
        month: "long",
        day: "numeric",
        year: "numeric"
    });
};

const normalizePost = (post) => {
    const images = Array.isArray(post.images) ? post.images : [];

    return {
        id: post.id,
        caption: post.caption || "",
        authorName:
            post.authorName ||
            post.author_name ||
            post.ownerName ||
            post.createdByName ||
            "Chatabs",
        createdAt:
            post.createdAt ||
            post.created_at ||
            post.date ||
            null,
        images: images
            .map((image, index) => {
                const imagePath =
                    image.imagePath ??
                    image.image_path ??
                    image.path ??
                    image.url ??
                    "";

                return {
                    id: image.id ?? `${post.id}-${index}`,
                    image: formatImageUrl(imagePath),
                    sortOrder: Number(
                        image.sortOrder ??
                        image.sort_order ??
                        index
                    )
                };
            })
            .filter((image) => image.image)
            .sort((first, second) => first.sortOrder - second.sortOrder)
    };
};

const Gallery = () => {
    const [galleryPhotos, setGalleryPhotos] = useState([]);

    useEffect(() => {
        const controller = new AbortController();

        const loadGallery = async () => {
            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/gallery/public`,
                    {
                        method: "GET",
                        cache: "no-store",
                        signal: controller.signal
                    }
                );

                if (!response.ok) {
                    throw new Error("Unable to load gallery photos.");
                }

                const payload = await response.json();

                if (payload.success === false) {
                    throw new Error(
                        payload.message || "Unable to load gallery photos."
                    );
                }

                const posts = Array.isArray(payload.posts)
                    ? payload.posts
                    : [];

                const photos = posts
                    .map(normalizePost)
                    .flatMap((post) =>
                        post.images.map((image) => ({
                            ...image,
                            postId: post.id,
                            caption: post.caption,
                            authorName: post.authorName,
                            createdAt: post.createdAt
                        }))
                    )
                    .sort((first, second) => {
                        const firstDate =
                            getValidDate(first.createdAt)?.getTime() || 0;

                        const secondDate =
                            getValidDate(second.createdAt)?.getTime() || 0;

                        return secondDate - firstDate;
                    });

                if (!controller.signal.aborted) {
                    setGalleryPhotos(photos);
                }
            } catch (error) {
                if (error.name !== "AbortError") {
                    setGalleryPhotos([]);
                }
            }
        };

        loadGallery();

        return () => controller.abort();
    }, []);

    const visiblePhotos = useMemo(
        () => galleryPhotos.slice(0, STANDARD_PHOTO_SLOTS),
        [galleryPhotos]
    );

    const overflowPhoto = galleryPhotos[STANDARD_PHOTO_SLOTS] || null;

    const gallerySlots = useMemo(
        () =>
            Array.from(
                { length: STANDARD_PHOTO_SLOTS },
                (_, index) => visiblePhotos[index] || null
            ),
        [visiblePhotos]
    );

    const totalGalleryPhotos = Math.max(
        galleryPhotos.length,
        FEATURED_GALLERY_SIZE
    );

    const remainingPhotos = Math.max(
        totalGalleryPhotos - STANDARD_PHOTO_SLOTS,
        0
    );

    const openGallery = () => {
        window.location.assign("/gallery");
    };

    const handleGalleryKeyDown = (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openGallery();
        }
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
                {gallerySlots.map((photo, index) => (
                    <div
                        className="gallery-card"
                        key={
                            photo
                                ? `${photo.postId}-${photo.id}`
                                : `gallery-fallback-${index}`
                        }
                        style={
                            photo
                                ? {
                                    backgroundImage: `url("${photo.image}")`
                                }
                                : undefined
                        }
                    >
                        {index === 0 && (
                            <div className="gallery-text">
                                <h2>
                                    Captured:{" "}
                                    {photo
                                        ? formatCapturedDate(photo.createdAt)
                                        : "June 12, 2026"}
                                </h2>

                                <p>
                                    By:{" "}
                                    {photo
                                        ? photo.authorName
                                        : "Juan Dela Cruz"}
                                </p>
                            </div>
                        )}
                    </div>
                ))}

                <div
                    className="gallery-card"
                    role="button"
                    tabIndex={0}
                    onClick={openGallery}
                    onKeyDown={handleGalleryKeyDown}
                    aria-label="View the complete Chatabs gallery"
                    style={
                        overflowPhoto
                            ? {
                                backgroundImage: `url("${overflowPhoto.image}")`
                            }
                            : undefined
                    }
                >
                    <h3>
                        +{remainingPhotos}
                    </h3>
                </div>
            </div>

            {/*
            STATIC GALLERY BACKUP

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
                >
                    <h3>+36</h3>
                </div>
            </div>
            */}
        </div>
    );
};

export default Gallery;
