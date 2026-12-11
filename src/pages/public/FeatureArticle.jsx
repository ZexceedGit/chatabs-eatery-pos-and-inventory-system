import { useState } from "react";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import "../../pages-css/FeatureArticle.css";
import {
    ArrowLeft,
    ArrowRight,
    CalendarDays,
    MapPin,
    Heart,
    Image as ImageIcon
} from "lucide-react";

const featureArticles = {
    "friendly-ambiance": {
        category: "THE CHATABS EXPERIENCE",
        date: "December 11, 2026",
        number: "01",
        title: "A Place Where Everyone Feels Welcome",
        subtitle:
            "Friendly Ambiance: A warm space to enjoy good food, meaningful conversations, and moments worth remembering.",
        image:
            "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1800&q=90",
        imageAlt: "Warm and welcoming dining environment",
        location: "Malinta, Los Baños, Laguna",
        introduction:
            "At Chatabs, we believe that enjoying a meal goes beyond what's served on the table. It's also about the atmosphere, the people around us, and the experience that makes every visit special.",
        paragraphs: [
            "A restaurant becomes memorable not only because of its food, but also because of how it makes people feel. Whether you're stopping by for a quick meal, meeting friends after class, or spending time with family, we want Chatabs to be a place where you feel comfortable and welcome.",
            "We appreciate the simple moments that happen around a dining table. Conversations with friends, family meals, and spontaneous visits are all part of the experience. These everyday moments are what make a local eatery special to its community.",
            "As a family-run eatery, we value the people who continue to visit and support us. Every customer is part of our growing journey. We hope to keep providing a familiar and welcoming place where everyone can enjoy good food and spend time together."
        ],
        closing:
            "Good food tastes even better when shared in a place that feels like home."
    },

    "celebrations": {
        category: "SHARED MOMENTS",
        date: "December 11, 2026",
        number: "02",
        title: "Good Food Makes Every Gathering Special",
        subtitle:
            "Perfect Place for Celebrations: Bringing people together through food, laughter, and shared experiences.",
        image:
            "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1800&q=90",
        imageAlt: "People gathering together around a celebration",
        location: "Malinta, Los Baños, Laguna",
        introduction:
            "Some of life's best moments happen when people come together. Whether it's a casual get-together or a meaningful celebration, sharing a meal makes those moments even more memorable.",
        paragraphs: [
            "Food has a special way of bringing people closer. Sitting around a table, sharing dishes, and catching up with one another can turn an ordinary day into something worth remembering.",
            "A gathering doesn't always need a grand occasion. Spending time with friends, enjoying a family meal, or simply taking a break with classmates can already be something worth celebrating.",
            "At Chatabs, we want every visit to be an enjoyable experience. Our goal is to provide satisfying meals and a welcoming environment where customers can make memories with the people who matter to them."
        ],
        closing:
            "Gather around the table, enjoy your favorite meals, and make every moment count."
    },

    "food": {
        category: "FOOD HIGHLIGHTS",
        date: "December 11, 2026",
        number: "03",
        title: "Generous Portions, Flavor in Every Bite",
        subtitle:
            "Food Ingredients Overload: Discover satisfying meals inspired by familiar Filipino flavors and generous servings.",
        image:
            "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1800&q=90",
        imageAlt: "Freshly prepared food with colorful ingredients",
        location: "Chatabs Eatery",
        introduction:
            "A satisfying meal starts with the combination of flavors, ingredients, and portions that make every bite enjoyable. At Chatabs, we want customers to have meals they can look forward to.",
        paragraphs: [
            "Filipino food is known for its variety of flavors and comforting combinations. From savory dishes to filling silog meals, these familiar flavors are part of the dining experience we want to share with our customers.",
            "A good meal should leave you feeling satisfied. We value generous servings and combinations that make every order worthwhile, whether you're having a quick lunch or sitting down for a full meal.",
            "Every dish contributes to the Chatabs experience. We continue to value the preparation, ingredients, and flavors that bring customers back to their favorite meals. Our goal is simple: serve food people can enjoy and share."
        ],
        closing:
            "Discover familiar Filipino flavors and enjoy a satisfying meal at Chatabs."
    }
};

const FeatureArticle = () => {
    const currentPath = window.location.pathname;
    const slug = currentPath.split("/").filter(Boolean).pop();
    const article = featureArticles[slug];

    const [imageError, setImageError] = useState(false);

    const goBack = () => {
        window.location.assign("/");
    };

    const openRelatedArticle = (relatedSlug) => {
        window.location.assign(`/features/${relatedSlug}`);
    };

    if (!article) {
        return (
            <>
                <Navbar />

                <main className="feature-article-page">
                    <div className="feature-article-not-found">
                        <h1>Article Not Found</h1>
                        <p>
                            The requested feature article is unavailable.
                        </p>

                        <button type="button" onClick={goBack}>
                            <ArrowLeft size={16} />
                            Return Home
                        </button>
                    </div>
                </main>

                <Footer />
            </>
        );
    }

    const relatedArticles = Object.entries(featureArticles)
        .filter(([relatedSlug]) => relatedSlug !== slug)
        .map(([relatedSlug, relatedArticle]) => ({
            slug: relatedSlug,
            ...relatedArticle
        }));

    return (
        <>
            <Navbar />

            <main className="feature-article-page">
                <article className="feature-article-container">

                    <div className="feature-article-navigation">
                        <button type="button" onClick={goBack}>
                            <ArrowLeft size={16} />
                            Back to Home
                        </button>

                        <span>
                            Features / {article.number}
                        </span>
                    </div>

                    <header className="feature-article-header">
                        <div className="feature-article-meta">
                            <span className="feature-article-category">
                                {article.category}
                            </span>

                            <span className="feature-article-date">
                                <CalendarDays size={14} />
                                {article.date}
                            </span>
                        </div>

                        <h1>{article.title}</h1>

                        <p className="feature-article-subtitle">
                            {article.subtitle}
                        </p>

                        <div className="feature-article-location">
                            <MapPin size={14} />
                            <span>{article.location}</span>

                            <span className="feature-article-meta-divider">
                                /
                            </span>

                            <span>Chatabs Journal</span>
                        </div>
                    </header>

                    <div className="feature-article-cover">
                        {imageError ? (
                            <div className="feature-article-image-fallback">
                                <ImageIcon size={45} />
                                <span>Chatabs Feature</span>
                            </div>
                        ) : (
                            <img
                                src={article.image}
                                alt={article.imageAlt}
                                onError={() => setImageError(true)}
                            />
                        )}

                        <div className="feature-article-cover-overlay">
                            <span>FEATURE {article.number}</span>
                            <strong>{article.category}</strong>
                        </div>
                    </div>

                    <div className="feature-article-content">
                        <div className="feature-article-body">
                            <p className="feature-article-introduction">
                                {article.introduction}
                            </p>

                            {article.paragraphs.map((paragraph, index) => (
                                <p
                                    className="feature-article-paragraph"
                                    key={index}
                                >
                                    {paragraph}
                                </p>
                            ))}

                            <div className="feature-article-quote">
                                <span>“</span>
                                <p>{article.closing}</p>
                            </div>

                            <div className="feature-article-signature">
                                <Heart size={16} />
                                <span>With care, from the Chatabs family.</span>
                            </div>
                        </div>
                    </div>

                    <section className="feature-related-section">
                        <div className="feature-related-heading">
                            <div>
                                <span>MORE FROM CHATABS</span>
                                <h2>Continue Reading</h2>
                                <p>
                                    There's more to discover. You might also
                                    enjoy these stories.
                                </p>
                            </div>

                            <span className="feature-related-count">
                                02 STORIES
                            </span>
                        </div>

                        <div className="feature-related-grid">
                            {relatedArticles.map((related) => (
                                <article
                                    className="feature-related-card"
                                    key={related.slug}
                                >
                                    <button
                                        type="button"
                                        className="feature-related-image"
                                        onClick={() =>
                                            openRelatedArticle(related.slug)
                                        }
                                        aria-label={`Read ${related.title}`}
                                    >
                                        <img
                                            src={related.image}
                                            alt={related.imageAlt}
                                            loading="lazy"
                                        />

                                        <span>
                                            FEATURE {related.number}
                                        </span>
                                    </button>

                                    <div className="feature-related-content">
                                        <div className="feature-related-meta">
                                            <span>{related.category}</span>
                                            <small>{related.date}</small>
                                        </div>

                                        <h3>{related.title}</h3>

                                        <p>{related.subtitle}</p>

                                        <button
                                            type="button"
                                            className="feature-related-read"
                                            onClick={() =>
                                                openRelatedArticle(related.slug)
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

                    <footer className="feature-article-footer">
                        <div>
                            <span>THE CHATABS JOURNAL</span>
                            <h3>
                                Thank you for being part of our story.
                            </h3>
                        </div>

                        <button
                            type="button"
                            onClick={goBack}
                        >
                            <ArrowLeft size={15} />
                            Back to Home
                        </button>
                    </footer>

                </article>
            </main>

            <Footer />
        </>
    );
};

export default FeatureArticle;