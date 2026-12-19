import { useCallback, useEffect, useMemo, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/Content.css";
import {
  Plus,
  Search,
  FileText,
  Edit3,
  Trash2,
  Eye,
  X,
  ImagePlus,
  Save,
  Send,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Image as ImageIcon,
  RefreshCw,
} from "lucide-react";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

const categoryOptions = [
  "News & Updates",
  "Food Highlights",
  "Our Story",
  "Promotions",
  "Behind the Scenes",
  "Announcements",
];

const emptyArticleForm = {
  title: "",
  category: "News & Updates",
  excerpt: "",
  content: "",
  image: "",
};

const getImageUrl = (imagePath) => {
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

const formatArticleDate = (value) => {
  if (!value) return "—";
  const normalized = typeof value === "string" ? value.replace(" ", "T") : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const normalizeArticle = (article) => ({
  id: String(article.id),
  title: article.title || "",
  slug: article.slug || "",
  category: article.category || "News & Updates",
  excerpt: article.excerpt || "",
  content: article.content || "",
  image: getImageUrl(article.coverImagePath ?? article.cover_image_path ?? ""),
  status: String(article.status).toLowerCase() === "published" ? "Published" : "Draft",
  date: formatArticleDate(
    article.updatedAt ??
      article.updated_at ??
      article.createdAt ??
      article.created_at
  ),
  publishedAt: article.publishedAt ?? article.published_at ?? null,
});

const ContentImage = ({ image, className = "" }) => {
  return (
    <div className={`content-image-placeholder ${className}`}>
      {image ? (
        <img src={image} alt="Article cover" />
      ) : (
        <div className="content-image-fallback">
          <ImageIcon size={23} />
        </div>
      )}
    </div>
  );
};

const Content = () => {
  const [articles, setArticles] = useState([]);
  const [activeFilter, setActiveFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [articleForm, setArticleForm] = useState(emptyArticleForm);
  const [imageFile, setImageFile] = useState(null);
  const [removeCurrentImage, setRemoveCurrentImage] = useState(false);
  const [formError, setFormError] = useState("");
  const [imageError, setImageError] = useState("");
  const [pageError, setPageError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewStatus, setPreviewStatus] = useState("Draft");

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    setPageError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/articles`, {
        credentials: "include",
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok || payload.success === false) {
        throw new Error(payload.message || "Unable to load articles.");
      }

      const rows = Array.isArray(payload.articles) ? payload.articles : [];
      setArticles(rows.map(normalizeArticle));
    } catch (error) {
      setPageError(error.message || "Unable to connect to the article service.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchArticles();
  }, [fetchArticles]);

  const publishedCount = articles.filter(
    (article) => article.status === "Published"
  ).length;

  const draftCount = articles.filter(
    (article) => article.status === "Draft"
  ).length;

  const filteredArticles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return articles.filter((article) => {
      const matchesFilter =
        activeFilter === "All" || article.status === activeFilter;

      const matchesSearch =
        article.title.toLowerCase().includes(query) ||
        article.category.toLowerCase().includes(query) ||
        article.excerpt.toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [articles, activeFilter, searchQuery]);

  const openEditor = (article = null) => {
    if (article) {
      setEditingId(article.id);
      setArticleForm({
        title: article.title,
        category: article.category,
        excerpt: article.excerpt,
        content: article.content,
        image: article.image,
      });
    } else {
      setEditingId(null);
      setArticleForm(emptyArticleForm);
    }

    setImageFile(null);
    setRemoveCurrentImage(false);
    setFormError("");
    setImageError("");
    setPreviewOpen(false);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    if (saving) return;

    setEditorOpen(false);
    setEditingId(null);
    setArticleForm(emptyArticleForm);
    setImageFile(null);
    setRemoveCurrentImage(false);
    setFormError("");
    setImageError("");
    setPreviewOpen(false);
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setArticleForm((currentForm) => ({
      ...currentForm,
      [name]: value,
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
      setArticleForm((currentForm) => ({
        ...currentForm,
        image: String(reader.result || ""),
      }));
      setImageFile(file);
      setRemoveCurrentImage(false);
      setImageError("");
    };

    reader.onerror = () => {
      setImageError("Unable to read this image. Please try again.");
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const removeImage = () => {
    setArticleForm((currentForm) => ({
      ...currentForm,
      image: "",
    }));
    setImageFile(null);
    setRemoveCurrentImage(true);
    setImageError("");
  };

  const handleSaveArticle = async (status) => {
    const title = articleForm.title.trim();
    const excerpt = articleForm.excerpt.trim();
    const content = articleForm.content.trim();

    if (!title) {
      setFormError("Please enter an article title.");
      return;
    }

    if (!excerpt) {
      setFormError("Please enter a short article description.");
      return;
    }

    if (!content) {
      setFormError("Please write the article content.");
      return;
    }

    setSaving(true);
    setFormError("");
    setPageError("");

    try {
      const formData = new FormData();
      formData.set("title", title);
      formData.set("category", articleForm.category);
      formData.set("excerpt", excerpt);
      formData.set("content", content);
      formData.set("status", status.toLowerCase());
      formData.set("removeImage", String(removeCurrentImage));

      if (imageFile) {
        formData.set("image", imageFile);
      }

      const response = await fetch(
        editingId
          ? `${API_BASE_URL}/api/articles/${editingId}`
          : `${API_BASE_URL}/api/articles`,
        {
          method: editingId ? "PUT" : "POST",
          credentials: "include",
          body: formData,
        }
      );

      const payload = await response.json().catch(() => ({}));

      if (!response.ok || payload.success === false) {
        throw new Error(payload.message || "Unable to save the article.");
      }

      await fetchArticles();

      setEditorOpen(false);
      setEditingId(null);
      setArticleForm(emptyArticleForm);
      setImageFile(null);
      setRemoveCurrentImage(false);
      setPreviewOpen(false);
    } catch (error) {
      setFormError(error.message || "Unable to save the article.");
    } finally {
      setSaving(false);
    }
  };

  const deleteArticle = async (articleId) => {
    const article = articles.find((item) => item.id === articleId);

    if (
      !window.confirm(
        `Delete "${article?.title}"? This cannot be undone.`
      )
    ) {
      return;
    }

    setDeletingId(articleId);
    setPageError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/articles/${articleId}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      const payload = await response.json().catch(() => ({}));

      if (!response.ok || payload.success === false) {
        throw new Error(payload.message || "Unable to delete the article.");
      }

      setArticles((currentArticles) =>
        currentArticles.filter((item) => item.id !== articleId)
      );
    } catch (error) {
      setPageError(error.message || "Unable to delete the article.");
    } finally {
      setDeletingId(null);
    }
  };

  const openPreview = () => {
    if (!articleForm.title.trim()) {
      setFormError("Please enter an article title before previewing.");
      return;
    }

    if (!articleForm.content.trim()) {
      setFormError("Please write some content before previewing.");
      return;
    }

    const currentArticle = articles.find(
      (article) => article.id === editingId
    );

    setPreviewStatus(currentArticle?.status || "Draft");
    setFormError("");
    setPreviewOpen(true);
  };

  const previewArticleFromList = (article) => {
    setArticleForm({
      title: article.title,
      category: article.category,
      excerpt: article.excerpt,
      content: article.content,
      image: article.image,
    });

    setPreviewStatus(article.status);
    setPreviewOpen(true);
  };

  const articleToPreview = {
    ...articleForm,
    status: previewStatus,
  };

  return (
    <div className="content-page">
      <InventoryBar activePage="Articles" />

      <main className="content-main">
        <div className="content-container">
          {!editorOpen ? (
            <>
              <header className="content-header">
                <div>
                  <div className="content-breadcrumb">
                    <span>Website Management</span>
                    <span>/</span>
                    <span>Articles</span>
                  </div>

                  <h1>Articles</h1>
                  <p>
                    Create and manage the articles displayed on your
                    promotional website.
                  </p>
                </div>

                <button
                  type="button"
                  className="content-create-button"
                  onClick={() => openEditor()}
                >
                  <Plus size={17} />
                  Write Article
                </button>
              </header>

              {pageError && (
                <div className="content-form-error" role="alert">
                  {pageError}
                  <button
                    type="button"
                    onClick={() => setPageError("")}
                    aria-label="Dismiss error"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              <section className="content-panel">
                <div className="content-toolbar">
                  <div className="content-filters">
                    {["All", "Published", "Draft"].map((filter) => (
                      <button
                        key={filter}
                        type="button"
                        className={activeFilter === filter ? "active" : ""}
                        onClick={() => setActiveFilter(filter)}
                      >
                        {filter}
                        <span>
                          {filter === "All"
                            ? articles.length
                            : filter === "Published"
                              ? publishedCount
                              : draftCount}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="content-search">
                    <Search size={16} />
                    <input
                      type="text"
                      placeholder="Search articles..."
                      value={searchQuery}
                      onChange={(event) =>
                        setSearchQuery(event.target.value)
                      }
                    />
                  </div>
                </div>

                <div className="content-table-wrapper">
                  <table className="content-table">
                    <thead>
                      <tr>
                        <th>Article</th>
                        <th>Category</th>
                        <th>Date Modified</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {loading ? (
                        <tr>
                          <td colSpan="5">
                            <div className="content-empty">
                              <RefreshCw size={22} />
                              <strong>Loading articles...</strong>
                            </div>
                          </td>
                        </tr>
                      ) : filteredArticles.length > 0 ? (
                        filteredArticles.map((article) => (
                          <tr key={article.id}>
                            <td>
                              <div className="content-table-title">
                                <ContentImage image={article.image} />

                                <div>
                                  <strong>{article.title}</strong>
                                  <span>{article.excerpt}</span>
                                </div>
                              </div>
                            </td>

                            <td>
                              <span className="content-category">
                                {article.category}
                              </span>
                            </td>

                            <td>
                              <span className="content-date">
                                <CalendarDays size={13} />
                                {article.date}
                              </span>
                            </td>

                            <td>
                              <span
                                className={`content-status ${
                                  article.status === "Published"
                                    ? "status-published"
                                    : "status-draft"
                                }`}
                              >
                                {article.status === "Published" ? (
                                  <CheckCircle2 size={13} />
                                ) : (
                                  <Clock3 size={13} />
                                )}
                                {article.status}
                              </span>
                            </td>

                            <td>
                              <div className="content-actions">
                                <button
                                  type="button"
                                  onClick={() => openEditor(article)}
                                  title="Edit article"
                                  aria-label={`Edit ${article.title}`}
                                >
                                  <Edit3 size={15} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    previewArticleFromList(article)
                                  }
                                  title="Preview article"
                                  aria-label={`Preview ${article.title}`}
                                >
                                  <Eye size={15} />
                                </button>

                                <button
                                  type="button"
                                  className="delete-action"
                                  onClick={() => deleteArticle(article.id)}
                                  disabled={deletingId === article.id}
                                  title="Delete article"
                                  aria-label={`Delete ${article.title}`}
                                >
                                  {deletingId === article.id ? (
                                    <RefreshCw size={15} />
                                  ) : (
                                    <Trash2 size={15} />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="5">
                            <div className="content-empty">
                              <FileText size={27} />
                              <strong>No articles found</strong>
                              <span>
                                Try another search or create a new article.
                              </span>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="content-table-footer">
                  Showing {filteredArticles.length} of {articles.length} articles
                </div>
              </section>
            </>
          ) : (
            <section className="content-editor">
              <div className="content-editor-header">
                <button
                  type="button"
                  className="content-back-button"
                  onClick={closeEditor}
                  disabled={saving}
                >
                  <ArrowLeft size={17} />
                  Back to Articles
                </button>

                <div className="content-editor-heading">
                  <div>
                    <h1>{editingId ? "Edit Article" : "Write Article"}</h1>
                    <p>
                      Write the content that will appear on the promotional
                      website.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="content-preview-button"
                    onClick={openPreview}
                  >
                    <Eye size={16} />
                    Preview
                  </button>
                </div>
              </div>

              <div className="content-editor-layout">
                <div className="content-editor-main">
                  <div className="content-editor-card">
                    <div className="content-field">
                      <label htmlFor="content-article-title">
                        Article Title
                      </label>
                      <input
                        id="content-article-title"
                        name="title"
                        type="text"
                        placeholder="Enter an interesting article title..."
                        value={articleForm.title}
                        onChange={handleFormChange}
                        maxLength={120}
                      />
                      <span className="content-field-counter">
                        {articleForm.title.length}/120
                      </span>
                    </div>

                    <div className="content-field">
                      <label htmlFor="content-article-category">
                        Category
                      </label>
                      <select
                        id="content-article-category"
                        name="category"
                        value={articleForm.category}
                        onChange={handleFormChange}
                      >
                        {categoryOptions.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="content-field">
                      <label htmlFor="content-article-excerpt">
                        Short Description
                      </label>
                      <textarea
                        id="content-article-excerpt"
                        name="excerpt"
                        rows={3}
                        placeholder="Write a short introduction that will appear before readers open the article..."
                        value={articleForm.excerpt}
                        onChange={handleFormChange}
                        maxLength={250}
                      />
                      <span className="content-field-counter">
                        {articleForm.excerpt.length}/250
                      </span>
                    </div>

                    <div className="content-field">
                      <label htmlFor="content-article-body">
                        Article Content
                      </label>
                      <textarea
                        id="content-article-body"
                        name="content"
                        className="content-content-input"
                        placeholder="Start writing your article here..."
                        value={articleForm.content}
                        onChange={handleFormChange}
                      />
                      <span className="content-editor-hint">
                        Separate paragraphs by leaving an empty line.
                      </span>
                    </div>
                  </div>
                </div>

                <aside className="content-editor-sidebar">
                  <div className="content-editor-card">
                    <div className="content-sidebar-title">
                      <h3>Cover Image</h3>
                      <span>Optional</span>
                    </div>

                    <ContentImage
                      image={articleForm.image}
                      className="content-cover-preview"
                    />

                    <input
                      id="content-cover-upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="content-file-input"
                      onChange={handleImageUpload}
                    />

                    <label
                      htmlFor="content-cover-upload"
                      className="content-upload-button"
                    >
                      <ImagePlus size={16} />
                      Choose Image
                    </label>

                    {articleForm.image && (
                      <button
                        type="button"
                        className="content-remove-image"
                        onClick={removeImage}
                      >
                        <X size={13} />
                        Remove Image
                      </button>
                    )}

                    <p className="content-upload-hint">
                      Recommended: landscape image. Maximum file size: 5 MB.
                    </p>

                    {imageError && (
                      <p className="content-image-error">{imageError}</p>
                    )}
                  </div>

                  <div className="content-editor-card content-publish-card">
                    <div className="content-sidebar-title">
                      <h3>Publishing</h3>
                    </div>

                    <div className="content-publish-info">
                      <div>
                        <Clock3 size={15} />
                        <span>Current status</span>
                      </div>

                      <strong>
                        {editingId
                          ? articles.find(
                              (article) => article.id === editingId
                            )?.status || "Draft"
                          : "New Draft"}
                      </strong>
                    </div>

                    <div className="content-publish-actions">
                      <button
                        type="button"
                        className="content-save-draft-button"
                        onClick={() => handleSaveArticle("Draft")}
                        disabled={saving}
                      >
                        {saving ? (
                          <RefreshCw size={16} />
                        ) : (
                          <Save size={16} />
                        )}
                        {saving ? "Saving..." : "Save as Draft"}
                      </button>

                      <button
                        type="button"
                        className="content-publish-button"
                        onClick={() => handleSaveArticle("Published")}
                        disabled={saving}
                      >
                        {saving ? (
                          <RefreshCw size={16} />
                        ) : (
                          <Send size={16} />
                        )}
                        {saving ? "Saving..." : "Publish Article"}
                      </button>
                    </div>

                    {formError && (
                      <p className="content-form-error">{formError}</p>
                    )}

                    <p className="content-publish-hint">
                      Published articles are saved to the database. Connecting
                      them to the public website is a separate integration.
                    </p>
                  </div>
                </aside>
              </div>
            </section>
          )}
        </div>
      </main>

      {previewOpen && (
        <div
          className="content-preview-overlay"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="content-preview-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="content-preview-modal-header">
              <div>
                <Eye size={17} />
                <strong>Article Preview</strong>
              </div>

              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close preview"
              >
                <X size={19} />
              </button>
            </div>

            <div className="content-preview-content">
              <ContentImage
                image={articleToPreview.image}
                className="content-preview-cover"
              />

              <div className="content-preview-article">
                <span className="content-preview-category">
                  {articleToPreview.category}
                </span>

                <h1>{articleToPreview.title || "Your Article Title"}</h1>

                <p className="content-preview-excerpt">
                  {articleToPreview.excerpt ||
                    "Your article description will appear here."}
                </p>

                <div className="content-preview-meta">
                  <span>
                    <CalendarDays size={14} />
                    Preview
                  </span>
                  <span>{articleToPreview.status}</span>
                </div>

                <div className="content-preview-body">
                  {articleToPreview.content || "Your article content..."}
                </div>
              </div>
            </div>

            <div className="content-preview-footer">
              <span>This is a preview of the article content.</span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Content;