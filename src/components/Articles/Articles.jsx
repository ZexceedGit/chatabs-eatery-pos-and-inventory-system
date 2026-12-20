import { useCallback, useEffect, useState } from "react";
import "./Articles.css";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const Articles = () => {
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadArticles = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(
                `${API_BASE_URL}/api/articles/public`
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to load articles."
                );
            }

            setArticles(
                Array.isArray(payload.articles)
                    ? payload.articles.slice(0, 3)
                    : []
            );
        } catch (err) {
            setError(
                err.message || "Unable to connect to the articles service."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadArticles();
    }, [loadArticles]);

    const handleViewAllArticles = () => {
        window.location.assign("/articles");
    };

    return (
        <div className="articles">
            <div className="articles-header">
                <div>
                    <h1>
                        Have you <span className="ignited2">Heard?</span>
                    </h1>

                    <p>
                        Stay updated with the latest buzz, fresh stories,
                        and exciting discoveries. Something new to hear about!
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleViewAllArticles}
                >
                    View All Article
                </button>
            </div>

            <div className="articles-grid">
                {loading ? (
                    <div className="article-card">
                        <p>Loading articles...</p>
                    </div>
                ) : error ? (
                    <div className="article-card">
                        <h2>Unable to Load Articles</h2>
                        <p>{error}</p>

                        <button
                            type="button"
                            onClick={loadArticles}
                        >
                            Try Again
                        </button>
                    </div>
                ) : articles.length > 0 ? (
                    articles.map((article) => (
                        <a
                            className="article-card"
                            key={article.id}
                            href={`/articles?id=${encodeURIComponent(article.id)}`}
                            aria-label={`Read ${article.title || "Untitled Article"}`}
                            style={{
                                textDecoration: "none"
                            }}
                        >
                            <h2>
                                {article.title || "Untitled Article"}
                            </h2>

                            <p>
                                {article.excerpt ||
                                    "Discover more about Chatabs in this article."}
                            </p>
                        </a>
                    ))
                ) : (
                    <div className="article-card">
                        <h2>No Published Articles Yet</h2>
                        <p>
                            Check back soon for stories and updates from Chatabs.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Articles;