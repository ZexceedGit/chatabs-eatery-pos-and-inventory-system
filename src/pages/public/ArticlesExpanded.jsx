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
    Clock3,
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

            setArticles(
                Array.isArray(payload.articles)
                    ? payload.articles
                    : []
            );

            setSelectedArticle((currentArticle) => {
                if (!currentArticle) return null;

                const updatedArticle = payload.articles?.find(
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
        if (!selectedArticle) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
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

        return articles.filter((article) => {
            const matchesCategory =
                selectedCategory === "All" ||
                article.category === selectedCategory;

            const matchesSearch =
                article.title?.toLowerCase().includes(search) ||
                article.excerpt?.toLowerCase().includes(search) ||
                article.category?.toLowerCase().includes(search) ||
                article.content?.toLowerCase().includes(search);

            return matchesCategory && matchesSearch;
        });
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
        setSelectedArticle(article);
        setImageErrors({});
        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    const closeArticle = () => {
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

    const renderArticleList = () => (
        <>
            <header className="articles-expanded-header">
                <span className="articles-expanded-eyebrow">
                    THE CHATABS JOURNAL
                </span>

                <h1>
                    Have You <span>Heard?</span>
                </h1>

                <p>
                    Discover stories, updates, food highlights, and
                    memorable moments from the Chatabs community.
                </p>

                <div className="articles-expanded-header-line"></div>
            </header>

            <section className="articles-expanded-content">
                <div className="articles-expanded-toolbar">
                    <div className="articles-expanded-heading">
                        <div>
                            <h2>Latest Articles</h2>
                            <p>
                                Stories and updates from our table.
                            </p>
                        </div>

                        <span className="articles-expanded-total">
                            {articles.length}{" "}
                            {articles.length === 1
                                ? "Article"
                                : "Articles"}
                        </span>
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

                <div className="articles-expanded-categories">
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
                        <div className="articles-expanded-grid">
                            {filteredArticles.map((article) => (
                                <article
                                    className="articles-expanded-card"
                                    key={article.id}
                                >
                                    <button
                                        type="button"
                                        className="articles-expanded-card-image"
                                        onClick={() => openArticle(article)}
                                        aria-label={`Read ${article.title}`}
                                    >
                                        {renderArticleImage(
                                            article,
                                            "",
                                            "articles-expanded-image-placeholder"
                                        )}

                                        <span className="articles-expanded-image-label">
                                            READ STORY
                                        </span>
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
                                            onClick={() => openArticle(article)}
                                        >
                                            Read Article
                                            <ArrowRight size={16} />
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>

                        <div className="articles-expanded-footer">
                            <span>
                                Showing {filteredArticles.length} of{" "}
                                {articles.length} articles
                            </span>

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
                    </>
                )}
            </section>
        </>
    );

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
                                <span></span>
                                <strong>END OF ARTICLE</strong>
                                <span></span>
                            </div>

                            <div className="articles-reader-thanks">
                                <strong>Thank you for reading.</strong>
                                <p>
                                    We appreciate you taking the time to
                                    explore the latest stories from Chatabs.
                                </p>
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
                                <p>
                                    Explore other stories and updates from
                                    our journal.
                                </p>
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