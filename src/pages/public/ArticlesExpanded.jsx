import { useCallback, useEffect, useMemo, useState } from "react";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import "../../pages-css/ArticlesExpanded.css";

import {
    ArrowLeft,
    ArrowRight,
    CalendarDays,
    Search,
    X,
    BookOpen,
    Newspaper,
    RefreshCw,
    ChevronRight
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const getImageUrl = (imagePath) => {
    if (!imagePath || typeof imagePath !== "string") {
        return null;
    }

    if (
        imagePath.startsWith("http://") ||
        imagePath.startsWith("https://")
    ) {
        return imagePath;
    }

    return `${API_BASE_URL}${imagePath.startsWith("/") ? "" : "/"}${imagePath}`;
};

const getDateValue = (value) => {
    if (!value) return 0;

    const date = new Date(String(value).replace(" ", "T"));

    return Number.isNaN(date.getTime()) ? 0 : date.getTime();
};

const formatDate = (value) => {
    if (!value) return "Recently published";

    const date = new Date(String(value).replace(" ", "T"));

    if (Number.isNaN(date.getTime())) {
        return "Recently published";
    }

    return date.toLocaleDateString("en-PH", {
        month: "long",
        day: "numeric",
        year: "numeric"
    });
};

const getArticleParagraphs = (content) => {
    if (!content || typeof content !== "string") {
        return [];
    }

    return content
        .trim()
        .split(/\r?\n\s*\r?\n/)
        .map((paragraph) => paragraph.trim())
        .filter(Boolean);
};

const ArticlesExpanded = () => {
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("All");

    const [selectedArticle, setSelectedArticle] = useState(null);
    const [imageErrors, setImageErrors] = useState({});

    const loadArticles = useCallback(async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const response = await fetch(
                `${API_BASE_URL}/api/articles/public`
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to load published articles."
                );
            }

            const loadedArticles = Array.isArray(payload.articles)
                ? payload.articles
                : [];

            setArticles(loadedArticles);

            setSelectedArticle((currentArticle) => {
                if (!currentArticle) return null;

                const updatedArticle = loadedArticles.find(
                    (article) =>
                        String(article.id) === String(currentArticle.id)
                );

                return updatedArticle || null;
            });
        } catch (err) {
            setError(
                err.message ||
                "Unable to connect to the articles service."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadArticles();
    }, [loadArticles]);

    useEffect(() => {
        const syncSelectedArticle = () => {
            const articleId = new URLSearchParams(
                window.location.search
            ).get("id");

            if (!articleId) {
                setSelectedArticle(null);
                return;
            }

            const matchingArticle = articles.find(
                (article) => String(article.id) === String(articleId)
            );

            setSelectedArticle(matchingArticle || null);
        };

        if (articles.length > 0) {
            syncSelectedArticle();
        }

        window.addEventListener("popstate", syncSelectedArticle);

        return () => {
            window.removeEventListener("popstate", syncSelectedArticle);
        };
    }, [articles]);

    useEffect(() => {
        if (!selectedArticle) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                const url = new URL(window.location.href);
                url.searchParams.delete("id");

                window.history.replaceState(
                    {},
                    "",
                    `${url.pathname}${url.search}${url.hash}`
                );

                setSelectedArticle(null);
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [selectedArticle]);

    const categories = useMemo(() => {
        const availableCategories = articles
            .map((article) => article.category)
            .filter(Boolean);

        return [
            "All",
            ...new Set(availableCategories)
        ];
    }, [articles]);

    const filteredArticles = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();

        return articles
            .filter((article) => {
                const matchesCategory =
                    selectedCategory === "All" ||
                    article.category === selectedCategory;

                const matchesSearch =
                    article.title?.toLowerCase().includes(search) ||
                    article.excerpt?.toLowerCase().includes(search) ||
                    article.category?.toLowerCase().includes(search) ||
                    article.content?.toLowerCase().includes(search);

                return matchesCategory && matchesSearch;
            })
            .sort(
                (a, b) =>
                    getDateValue(b.publishedAt) -
                    getDateValue(a.publishedAt)
            );
    }, [articles, searchTerm, selectedCategory]);

    const relatedArticles = useMemo(() => {
        if (!selectedArticle) return [];

        return articles
            .filter(
                (article) =>
                    String(article.id) !== String(selectedArticle.id)
            )
            .slice(0, 3);
    }, [articles, selectedArticle]);

    const openArticle = (article) => {
        const url = new URL(window.location.href);
        url.searchParams.set("id", String(article.id));

        window.history.pushState(
            { articleId: article.id },
            "",
            `${url.pathname}${url.search}${url.hash}`
        );

        setSelectedArticle(article);
        setImageErrors({});

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    const closeArticle = () => {
        const url = new URL(window.location.href);
        url.searchParams.delete("id");

        window.history.replaceState(
            {},
            "",
            `${url.pathname}${url.search}${url.hash}`
        );

        setSelectedArticle(null);

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    const clearSearch = () => {
        setSearchTerm("");
        setSelectedCategory("All");
    };

    const handleImageError = (imageId) => {
        setImageErrors((current) => ({
            ...current,
            [imageId]: true
        }));
    };

    const renderArticleImage = (article, className, fallbackClass) => {
        const imageUrl = getImageUrl(article.coverImagePath);
        const hasError = imageErrors[String(article.id)];

        if (!imageUrl || hasError) {
            return (
                <div className={fallbackClass}>
                    <Newspaper size={32} />
                    <span>Chatabs Journal</span>
                </div>
            );
        }

        return (
            <img
                className={className}
                src={imageUrl}
                alt={article.title}
                onError={() => handleImageError(article.id)}
            />
        );
    };

    const renderArticleList = () => {
        const featuredArticle = filteredArticles[0];
        const previousArticles = filteredArticles.slice(1);

        return (
            <>
                <header className="articles-expanded-header">
                    <div className="articles-expanded-header-title">
                        <span className="articles-expanded-eyebrow">
                            THE CHATABS JOURNAL
                        </span>

                        <h1>
                            Have You <span>Heard?</span>
                        </h1>
                    </div>

                    <p className="articles-expanded-header-description">
                        Discover stories, updates, food highlights, and
                        memorable moments from the Chatabs community.
                    </p>
                </header>

                <section className="articles-expanded-content">
                    <div className="articles-expanded-toolbar">
                        <div className="articles-expanded-heading">
                            <span className="articles-expanded-section-label">
                                EXPLORE THE JOURNAL
                            </span>

                            <h2>Stories from Chatabs</h2>
                        </div>

                        <div className="articles-expanded-search">
                            <Search size={17} />

                            <input
                                type="text"
                                placeholder="Search articles..."
                                value={searchTerm}
                                onChange={(event) =>
                                    setSearchTerm(event.target.value)
                                }
                            />

                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm("")}
                                    aria-label="Clear search"
                                >
                                    <X size={15} />
                                </button>
                            )}
                        </div>
                    </div>

                    <div
                        className="articles-expanded-categories"
                        role="group"
                        aria-label="Filter articles by category"
                    >
                        {categories.map((category) => (
                            <button
                                type="button"
                                key={category}
                                className={
                                    selectedCategory === category
                                        ? "active"
                                        : ""
                                }
                                onClick={() => setSelectedCategory(category)}
                                aria-pressed={selectedCategory === category}
                            >
                                {category}
                            </button>
                        ))}
                    </div>

                    {loading ? (
                        <div className="articles-expanded-state">
                            <RefreshCw
                                size={25}
                                className="articles-expanded-spinning"
                            />
                            <p>Loading articles...</p>
                        </div>
                    ) : error ? (
                        <div className="articles-expanded-state error">
                            <Newspaper size={32} />

                            <h3>Unable to load articles</h3>

                            <p>{error}</p>

                            <button
                                type="button"
                                onClick={() => loadArticles(true)}
                                disabled={refreshing}
                            >
                                Try Again
                            </button>
                        </div>
                    ) : filteredArticles.length === 0 ? (
                        <div className="articles-expanded-state">
                            <div className="articles-expanded-empty-icon">
                                <BookOpen size={28} />
                            </div>

                            <h3>
                                {articles.length === 0
                                    ? "No published articles yet"
                                    : "No articles found"}
                            </h3>

                            <p>
                                {articles.length === 0
                                    ? "Check back soon for stories and updates from Chatabs."
                                    : "Try another search term or choose a different category."}
                            </p>

                            {(searchTerm || selectedCategory !== "All") && (
                                <button
                                    type="button"
                                    className="articles-expanded-clear-button"
                                    onClick={clearSearch}
                                >
                                    Clear Filters
                                </button>
                            )}
                        </div>
                    ) : (
                        <>
                            <article className="articles-expanded-featured">
                                <button
                                    type="button"
                                    className="articles-expanded-featured-image"
                                    onClick={() => openArticle(featuredArticle)}
                                    aria-label={`Read ${featuredArticle.title}`}
                                >
                                    {renderArticleImage(
                                        featuredArticle,
                                        "",
                                        "articles-expanded-featured-placeholder"
                                    )}

                                    <span className="articles-expanded-featured-label">
                                        LATEST STORY
                                    </span>
                                </button>

                                <div className="articles-expanded-featured-content">
                                    <div className="articles-expanded-featured-meta">
                                        <span>
                                            {featuredArticle.category ||
                                                "Chatabs Stories"}
                                        </span>

                                        <small>
                                            <CalendarDays size={13} />
                                            {formatDate(
                                                featuredArticle.publishedAt
                                            )}
                                        </small>
                                    </div>

                                    <h2>{featuredArticle.title}</h2>

                                    <p>
                                        {featuredArticle.excerpt ||
                                            "Discover more about Chatabs in this article."}
                                    </p>

                                    <button
                                        type="button"
                                        className="articles-expanded-featured-button"
                                        onClick={() =>
                                            openArticle(featuredArticle)
                                        }
                                    >
                                        Read Full Story
                                        <ArrowRight size={17} />
                                    </button>
                                </div>
                            </article>

                            {previousArticles.length > 0 && (
                                <section className="articles-expanded-previous">
                                    <div className="articles-expanded-previous-heading">
                                        <div>
                                            <span className="articles-expanded-section-label">
                                                FROM THE JOURNAL
                                            </span>

                                            <h2>More Stories</h2>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => loadArticles(true)}
                                            disabled={refreshing}
                                        >
                                            <RefreshCw
                                                size={14}
                                                className={
                                                    refreshing
                                                        ? "articles-expanded-spinning"
                                                        : ""
                                                }
                                            />
                                            Refresh
                                        </button>
                                    </div>

                                    <div className="articles-expanded-list">
                                        {previousArticles.map((article) => (
                                            <article
                                                className="articles-expanded-card"
                                                key={article.id}
                                            >
                                                <button
                                                    type="button"
                                                    className="articles-expanded-card-image"
                                                    onClick={() =>
                                                        openArticle(article)
                                                    }
                                                    aria-label={`Read ${article.title}`}
                                                >
                                                    {renderArticleImage(
                                                        article,
                                                        "",
                                                        "articles-expanded-image-placeholder"
                                                    )}
                                                </button>

                                                <div className="articles-expanded-card-body">
                                                    <div className="articles-expanded-card-meta">
                                                        <span>
                                                            {article.category ||
                                                                "Chatabs Stories"}
                                                        </span>

                                                        <small>
                                                            <CalendarDays size={12} />
                                                            {formatDate(
                                                                article.publishedAt
                                                            )}
                                                        </small>
                                                    </div>

                                                    <h3>{article.title}</h3>

                                                    <p>
                                                        {article.excerpt ||
                                                            "Discover more about Chatabs in this article."}
                                                    </p>

                                                    <button
                                                        type="button"
                                                        className="articles-expanded-read-button"
                                                        onClick={() =>
                                                            openArticle(article)
                                                        }
                                                    >
                                                        Read Story
                                                        <ArrowRight size={15} />
                                                    </button>
                                                </div>
                                            </article>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {previousArticles.length === 0 && (
                                <div className="articles-expanded-single-refresh">
                                    <button
                                        type="button"
                                        onClick={() => loadArticles(true)}
                                        disabled={refreshing}
                                    >
                                        <RefreshCw
                                            size={14}
                                            className={
                                                refreshing
                                                    ? "articles-expanded-spinning"
                                                    : ""
                                            }
                                        />
                                        Refresh
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </section>
            </>
        );
    };

    const renderArticleReader = () => {
        const paragraphs = getArticleParagraphs(
            selectedArticle.content
        );

        return (
            <div className="articles-reader">
                <div className="articles-reader-navigation">
                    <button
                        type="button"
                        onClick={closeArticle}
                    >
                        <ArrowLeft size={16} />
                        Back to Articles
                    </button>

                    <span>
                        The Chatabs Journal
                        <ChevronRight size={13} />
                        {selectedArticle.category || "Article"}
                    </span>
                </div>

                <article className="articles-reader-container">
                    <header className="articles-reader-header">
                        <div className="articles-reader-meta">
                            <span className="articles-reader-category">
                                {selectedArticle.category || "Chatabs Stories"}
                            </span>

                            <span className="articles-reader-date">
                                <CalendarDays size={14} />
                                {formatDate(selectedArticle.publishedAt)}
                            </span>
                        </div>

                        <h1>{selectedArticle.title}</h1>

                        {selectedArticle.excerpt && (
                            <p className="articles-reader-excerpt">
                                {selectedArticle.excerpt}
                            </p>
                        )}

                        <div className="articles-reader-byline">
                            <div className="articles-reader-author">
                                <div className="articles-reader-author-mark">
                                    C
                                </div>

                                <div>
                                    <strong>Chatabs</strong>
                                    <span>Official Journal</span>
                                </div>
                            </div>

                            <span className="articles-reader-publication">
                                <Newspaper size={14} />
                                Published Article
                            </span>
                        </div>
                    </header>

                    {selectedArticle.coverImagePath && (
                        <div className="articles-reader-cover">
                            {renderArticleImage(
                                selectedArticle,
                                "",
                                "articles-reader-cover-fallback"
                            )}
                        </div>
                    )}

                    <div className="articles-reader-layout">
                        <div className="articles-reader-main">
                            <div className="articles-reader-body">
                                {paragraphs.length > 0 ? (
                                    paragraphs.map((paragraph, index) => (
                                        <p key={index}>
                                            {paragraph}
                                        </p>
                                    ))
                                ) : (
                                    <p>
                                        This article does not have any
                                        written content yet.
                                    </p>
                                )}
                            </div>

                            <div className="articles-reader-end">
                                <strong>END OF ARTICLE</strong>
                            </div>

                            <div className="articles-reader-thanks">
                                <span className="articles-reader-thanks-line"></span>

                                <div>
                                    <strong>Thank you for reading.</strong>

                                    <p>
                                        We appreciate you taking the time to
                                        explore the latest stories from Chatabs.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </article>

                {relatedArticles.length > 0 && (
                    <section className="articles-reader-related">
                        <div className="articles-reader-related-heading">
                            <div>
                                <span>KEEP READING</span>
                                <h2>More from Chatabs</h2>
                            </div>

                            <button
                                type="button"
                                onClick={closeArticle}
                            >
                                All Articles
                                <ArrowRight size={15} />
                            </button>
                        </div>

                        <div className="articles-reader-related-grid">
                            {relatedArticles.map((article) => (
                                <article
                                    className="articles-reader-related-card"
                                    key={article.id}
                                >
                                    <button
                                        type="button"
                                        className="articles-reader-related-image"
                                        onClick={() => openArticle(article)}
                                        aria-label={`Read ${article.title}`}
                                    >
                                        {renderArticleImage(
                                            article,
                                            "",
                                            "articles-reader-related-placeholder"
                                        )}
                                    </button>

                                    <div className="articles-reader-related-content">
                                        <span>
                                            {article.category ||
                                                "Chatabs Stories"}
                                        </span>

                                        <h3>{article.title}</h3>

                                        <p>
                                            {article.excerpt ||
                                                "Discover more about Chatabs in this article."}
                                        </p>

                                        <small>
                                            {formatDate(article.publishedAt)}
                                        </small>

                                        <button
                                            type="button"
                                            onClick={() => openArticle(article)}
                                        >
                                            Read Story
                                            <ArrowRight size={14} />
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </section>
                )}
            </div>
        );
    };

    return (
        <>
            <Navbar />

            <main className="articles-expanded-page">
                <div className="articles-expanded-container">
                    {selectedArticle
                        ? renderArticleReader()
                        : renderArticleList()}
                </div>
            </main>

            <Footer />
        </>
    );
};

export default ArticlesExpanded;