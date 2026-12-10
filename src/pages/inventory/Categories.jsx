import { useEffect, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/Categories.css";
import {
  Plus,
  Search,
  Utensils,
  LayoutGrid,
  List,
  Pencil,
  Trash2,
  Eye,
  X,
  ChefHat,
  Package,
  Check,
  ChevronDown,
  ArrowLeft,
  Layers3,
  ImagePlus,
} from "lucide-react";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

const CATEGORIES_API_URL = `${API_BASE_URL}/api/categories`;
const MENU_ITEMS_API_URL = `${API_BASE_URL}/api/menu-items`;
const INVENTORY_ITEMS_API_URL = `${API_BASE_URL}/api/inventory-items`;

const emptyFoodForm = {
  name: "",
  categoryId: "",
  description: "",
  price: "",
  available: true,
  image: "",
  recipe: [],
};

const emptyCategoryForm = {
  name: "",
  description: "",
};

const readApiResponse = async (response) => {
  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok || data.success === false) {
    throw new Error(data.message || "The request could not be completed.");
  }

  return data;
};

const getImageUrl = (imagePath) => {
  if (!imagePath) return "";

  if (
    imagePath.startsWith("http://") ||
    imagePath.startsWith("https://") ||
    imagePath.startsWith("blob:")
  ) {
    return imagePath;
  }

  return `${API_BASE_URL.replace(/\/+$/, "")}${imagePath}`;
};

const mapCategory = (category) => ({
  id: String(category.id),
  name: category.name,
  description: category.description || "",
  image: getImageUrl(category.imagePath || ""),
});

const mapInventoryItem = (item) => ({
  id: String(item.id),
  name: item.name,
  unit: item.unit,
  currentStock: Number(item.currentStock || 0),
  categoryId: item.categoryId ? String(item.categoryId) : "",
});

const mapMenuItem = (item) => ({
  id: String(item.id),
  sku: item.sku || "",
  name: item.name,
  categoryId: String(item.categoryId),
  description: item.description || "",
  price: Number(item.price),
  available: Boolean(item.isAvailable),
  imagePath: item.imagePath || null,
  image: getImageUrl(item.imagePath || ""),
  recipe: (item.recipe || []).map((line) => ({
    inventoryItemId: String(line.inventoryItemId),
    ingredientName: line.ingredientName,
    unit: line.unit,
    quantity: Number(line.quantity),
  })),
});

const CategoryThumbnail = ({ image, className = "" }) => (
  <div className={`categories-category-thumbnail ${className}`}>
    {image ? (
      <img src={image} alt="" />
    ) : (
      <Layers3 size={22} strokeWidth={1.8} />
    )}
  </div>
);

const FoodThumbnail = ({ image, className = "" }) => (
  <div className={`categories-food-thumbnail ${className}`}>
    {image ? (
      <img src={image} alt="" />
    ) : (
      <ChefHat size={21} strokeWidth={1.8} />
    )}
  </div>
);

const Categories = () => {
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);

  const [categoryLoading, setCategoryLoading] = useState(true);
  const [categoryLoadError, setCategoryLoadError] = useState("");
  const [reloadData, setReloadData] = useState(0);

  const [pageMode, setPageMode] = useState("categories");
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);

  const [categoryViewMode, setCategoryViewMode] = useState("grid");
  const [foodViewMode, setFoodViewMode] = useState("grid");

  const [categorySearch, setCategorySearch] = useState("");
  const [foodSearch, setFoodSearch] = useState("");

  const [categoryModal, setCategoryModal] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState(emptyCategoryForm);
  const [categoryError, setCategoryError] = useState("");
  const [categoryNotice, setCategoryNotice] = useState("");
  const [categorySaving, setCategorySaving] = useState(false);

  const [foodModal, setFoodModal] = useState("");
  const [selectedFood, setSelectedFood] = useState(null);
  const [foodForm, setFoodForm] = useState(emptyFoodForm);
  const [foodError, setFoodError] = useState("");
  const [foodSaving, setFoodSaving] = useState(false);

  const [foodImageFile, setFoodImageFile] = useState(null);
  const [foodImagePreview, setFoodImagePreview] = useState("");
  const [removeFoodImage, setRemoveFoodImage] = useState(false);

  useEffect(() => {
    if (!foodImageFile) {
      setFoodImagePreview("");
      return undefined;
    }

    const previewUrl = URL.createObjectURL(foodImageFile);
    setFoodImagePreview(previewUrl);

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [foodImageFile]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadData = async () => {
      setCategoryLoading(true);
      setCategoryLoadError("");

      try {
        const [categoryResponse, menuResponse, inventoryResponse] =
          await Promise.all([
            fetch(CATEGORIES_API_URL, {
              credentials: "include",
              signal: controller.signal,
            }),
            fetch(MENU_ITEMS_API_URL, {
              credentials: "include",
              signal: controller.signal,
            }),
            fetch(INVENTORY_ITEMS_API_URL, {
              credentials: "include",
              signal: controller.signal,
            }),
          ]);

        const [categoryData, menuData, inventoryData] =
          await Promise.all([
            readApiResponse(categoryResponse),
            readApiResponse(menuResponse),
            readApiResponse(inventoryResponse),
          ]);

        if (!Array.isArray(categoryData.categories)) {
          throw new Error("Invalid categories response from the server.");
        }

        if (!Array.isArray(menuData.items)) {
          throw new Error("Invalid menu items response from the server.");
        }

        if (!Array.isArray(inventoryData.items)) {
          throw new Error("Invalid inventory items response from the server.");
        }

        if (!active) return;

        setCategories(
          categoryData.categories
            .filter((category) => category.categoryType === "menu")
            .map(mapCategory)
        );

        setMenuItems(menuData.items.map(mapMenuItem));

        setInventoryItems(
          inventoryData.items.map(mapInventoryItem)
        );
      } catch (error) {
        if (!active || controller.signal.aborted) return;

        setCategoryLoadError(
          error instanceof Error
            ? error.message
            : "Unable to retrieve menu data."
        );
      } finally {
        if (active) {
          setCategoryLoading(false);
        }
      }
    };

    loadData();

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadData]);

  const selectedCategoryData = categories.find(
    (category) => category.id === selectedCategoryId
  );

  const getCategoryName = (categoryId) =>
    categories.find(
      (category) => category.id === String(categoryId)
    )?.name || "Uncategorized";

  const getIngredient = (ingredientId) =>
    inventoryItems.find(
      (ingredient) => ingredient.id === String(ingredientId)
    );

  const getCategoryItems = (categoryId) =>
    menuItems.filter(
      (item) => item.categoryId === String(categoryId)
    );

  const getCategoryAvailableCount = (categoryId) =>
    getCategoryItems(categoryId).filter(
      (item) => item.available
    ).length;

  const filteredCategories = categories.filter((category) => {
    const query = categorySearch.toLowerCase();

    return (
      category.name.toLowerCase().includes(query) ||
      category.description.toLowerCase().includes(query)
    );
  });

  const filteredFoods = menuItems.filter((item) => {
    const matchesCategory =
      item.categoryId === selectedCategoryId;

    const query = foodSearch.toLowerCase();

    const matchesSearch =
      item.name.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query);

    return matchesCategory && matchesSearch;
  });

  const openCategory = (category) => {
    setSelectedCategoryId(category.id);
    setFoodSearch("");
    setPageMode("foods");
    setCategoryNotice("");
  };

  const backToCategories = () => {
    setPageMode("categories");
    setSelectedCategoryId(null);
    setFoodSearch("");
  };

  const openAddCategory = () => {
    setSelectedCategory(null);
    setCategoryForm(emptyCategoryForm);
    setCategoryError("");
    setCategoryModal("add");
  };

  const openEditCategory = (category) => {
    setSelectedCategory(category);
    setCategoryForm({
      name: category.name,
      description: category.description || "",
    });
    setCategoryError("");
    setCategoryModal("edit");
  };

  const closeCategoryModal = () => {
    setCategoryModal("");
    setSelectedCategory(null);
    setCategoryError("");
    setCategorySaving(false);
  };

  const handleSaveCategory = async (event) => {
    event.preventDefault();

    const name = categoryForm.name.trim();

    if (!name) {
      setCategoryError("Please enter a category name.");
      return;
    }

    const duplicate = categories.some(
      (category) =>
        category.name.toLowerCase() === name.toLowerCase() &&
        category.id !== selectedCategory?.id
    );

    if (duplicate) {
      setCategoryError("This category already exists.");
      return;
    }

    const payload = {
      name,
      categoryType: "menu",
      description: categoryForm.description.trim() || null,
    };

    const isAdding = categoryModal === "add";

    try {
      setCategorySaving(true);
      setCategoryError("");

      const response = await fetch(
        isAdding
          ? CATEGORIES_API_URL
          : `${CATEGORIES_API_URL}/${selectedCategory.id}`,
        {
          method: isAdding ? "POST" : "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify(payload),
        }
      );

      const data = await readApiResponse(response);

      const savedCategory = mapCategory(data.category);

      if (isAdding) {
        setCategories((current) => [
          ...current,
          savedCategory,
        ]);
      } else {
        setCategories((current) =>
          current.map((category) =>
            category.id === selectedCategory.id
              ? savedCategory
              : category
          )
        );
      }

      closeCategoryModal();
    } catch (error) {
      setCategoryError(
        error instanceof Error
          ? error.message
          : "Unable to save category."
      );
    } finally {
      setCategorySaving(false);
    }
  };

  const deleteCategory = async (category) => {
    const hasItems = menuItems.some(
      (item) => item.categoryId === category.id
    );

    if (hasItems) {
      setCategoryNotice(
        `The "${category.name}" category still contains food items. Move or remove them before deleting this category.`
      );
      return;
    }

    if (categories.length <= 1) {
      setCategoryNotice("At least one category must remain.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${category.name}"?`
    );

    if (!confirmed) return;

    try {
      setCategoryNotice("");

      const response = await fetch(
        `${CATEGORIES_API_URL}/${category.id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      await readApiResponse(response);

      setCategories((current) =>
        current.filter((item) => item.id !== category.id)
      );
    } catch (error) {
      setCategoryNotice(
        error instanceof Error
          ? error.message
          : "Unable to delete category."
      );
    }
  };

  const openAddFood = () => {
    setSelectedFood(null);
    setFoodForm({
      ...emptyFoodForm,
      categoryId: selectedCategoryId || categories[0]?.id || "",
    });
    setFoodImageFile(null);
    setRemoveFoodImage(false);
    setFoodError("");
    setFoodModal("add");
  };

  const openEditFood = (item) => {
    setSelectedFood(item);

    setFoodForm({
      name: item.name,
      categoryId: item.categoryId,
      description: item.description,
      price: String(item.price),
      available: item.available,
      image: item.image || "",
      recipe: item.recipe.map((line) => ({
        inventoryItemId: String(line.inventoryItemId),
        quantity: String(line.quantity),
      })),
    });

    setFoodImageFile(null);
    setRemoveFoodImage(false);
    setFoodError("");
    setFoodModal("edit");
  };

  const openFoodDetails = (item) => {
    setSelectedFood(item);
    setFoodModal("details");
  };

  const closeFoodModal = () => {
    setFoodModal("");
    setSelectedFood(null);
    setFoodError("");
    setFoodImageFile(null);
    setRemoveFoodImage(false);
  };

  const handleFoodFormChange = (field, value) => {
    setFoodForm((current) => ({
      ...current,
      [field]: value,
    }));

    setFoodError("");
  };

  const handleFoodImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setFoodError("Only JPG, PNG, and WEBP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFoodError("The image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    setFoodImageFile(file);
    setRemoveFoodImage(false);
    setFoodError("");
  };

  const handleRemoveFoodImage = () => {
    setFoodImageFile(null);
    setFoodForm((current) => ({
      ...current,
      image: "",
    }));

    setRemoveFoodImage(foodModal === "edit");
  };

  const handleRecipeChange = (index, field, value) => {
    setFoodForm((current) => ({
      ...current,
      recipe: current.recipe.map((line, lineIndex) =>
        lineIndex === index
          ? { ...line, [field]: value }
          : line
      ),
    }));

    setFoodError("");
  };

  const addRecipeLine = () => {
    if (inventoryItems.length === 0) {
      setFoodError(
        "Add inventory ingredients in Stocks before creating a recipe."
      );
      return;
    }

    setFoodForm((current) => ({
      ...current,
      recipe: [
        ...current.recipe,
        {
          inventoryItemId: "",
          quantity: "",
        },
      ],
    }));

    setFoodError("");
  };

  const removeRecipeLine = (index) => {
    setFoodForm((current) => ({
      ...current,
      recipe: current.recipe.filter(
        (_, lineIndex) => lineIndex !== index
      ),
    }));

    setFoodError("");
  };

  const handleSaveFood = async (event) => {
    event.preventDefault();
    setFoodError("");

    const price = Number(foodForm.price);

    if (!foodForm.name.trim()) {
      setFoodError("Please enter a food name.");
      return;
    }

    if (!foodForm.categoryId) {
      setFoodError("Please select a category.");
      return;
    }

    if (
      foodForm.price === "" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      setFoodError("Please enter a valid selling price.");
      return;
    }

    const recipe = [];

    for (const line of foodForm.recipe) {
      const inventoryItemId = String(line.inventoryItemId || "");
      const quantity = Number(line.quantity);

      if (
        !inventoryItemId ||
        !getIngredient(inventoryItemId) ||
        !Number.isFinite(quantity) ||
        quantity <= 0
      ) {
        setFoodError(
          "Choose a valid inventory ingredient and enter its required quantity."
        );
        return;
      }

      recipe.push({
        inventoryItemId,
        quantity,
      });
    }

    const ingredientIds = recipe.map(
      (line) => line.inventoryItemId
    );

    if (new Set(ingredientIds).size !== ingredientIds.length) {
      setFoodError(
        "Each ingredient should only appear once in the recipe."
      );
      return;
    }

    const formData = new FormData();

    formData.append("name", foodForm.name.trim());
    formData.append("categoryId", foodForm.categoryId);
    formData.append("description", foodForm.description.trim());
    formData.append("price", String(price));
    formData.append("available", String(foodForm.available));
    formData.append("recipe", JSON.stringify(recipe));
    formData.append("removeImage", String(removeFoodImage));

    if (foodImageFile) {
      formData.append("image", foodImageFile);
    }

    const isAdding = foodModal === "add";

    try {
      setFoodSaving(true);

      const response = await fetch(
        isAdding
          ? MENU_ITEMS_API_URL
          : `${MENU_ITEMS_API_URL}/${selectedFood.id}`,
        {
          method: isAdding ? "POST" : "PUT",
          credentials: "include",
          body: formData,
        }
      );

      const data = await readApiResponse(response);

      if (!data.item) {
        throw new Error("The server did not return the saved menu item.");
      }

      const savedFood = mapMenuItem(data.item);

      if (isAdding) {
        setMenuItems((current) => [
          ...current,
          savedFood,
        ]);
      } else {
        setMenuItems((current) =>
          current.map((item) =>
            item.id === savedFood.id
              ? savedFood
              : item
          )
        );
      }

      closeFoodModal();
    } catch (error) {
      setFoodError(
        error instanceof Error
          ? error.message
          : "Unable to save food item."
      );
    } finally {
      setFoodSaving(false);
    }
  };

  const toggleFoodAvailability = async (item) => {
    const nextAvailability = !item.available;

    try {
      const response = await fetch(
        `${MENU_ITEMS_API_URL}/${item.id}/availability`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            available: nextAvailability,
          }),
        }
      );

      await readApiResponse(response);

      setMenuItems((current) =>
        current.map((food) =>
          food.id === item.id
            ? { ...food, available: nextAvailability }
            : food
        )
      );
    } catch (error) {
      setCategoryNotice(
        error instanceof Error
          ? error.message
          : "Unable to update food availability."
      );
    }
  };

  const deleteFood = async (item) => {
    const confirmed = window.confirm(
      `Are you sure you want to remove "${item.name}" from the menu?`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${MENU_ITEMS_API_URL}/${item.id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      await readApiResponse(response);

      setMenuItems((current) =>
        current.filter((food) => food.id !== item.id)
      );
    } catch (error) {
      setCategoryNotice(
        error instanceof Error
          ? error.message
          : "Unable to remove food item."
      );
    }
  };

  const totalFoodCount = menuItems.length;

  const activeFoodImage =
    foodImagePreview ||
    (!removeFoodImage ? foodForm.image : "");

  return (
    <div className="inventory-layout categories-layout">
      <InventoryBar activePage="Categories" />

      <main className="inventory-page categories-page">
        <header className="categories-header">
          <div>
            <span className="categories-eyebrow">
              INVENTORY MANAGEMENT
            </span>

            <h1>Categories</h1>

            <p>
              Organize your food items and manage their recipes.
            </p>
          </div>

          <button
            type="button"
            className="categories-header-button"
            onClick={
              pageMode === "categories"
                ? openAddCategory
                : openAddFood
            }
            disabled={
              categoryLoading ||
              categoryLoadError !== "" ||
              (pageMode === "foods" && categories.length === 0)
            }
          >
            <Plus size={17} />
            {pageMode === "categories" ? "Add Category" : "Add Food"}
          </button>
        </header>

        {categoryLoadError && (
          <div className="categories-notice">
            <span>{categoryLoadError}</span>
            <button
              type="button"
              onClick={() => setReloadData((current) => current + 1)}
            >
              Retry
            </button>
          </div>
        )}

        {pageMode === "categories" && (
          <section className="categories-main-section">
            <div className="categories-section-heading">
              <div>
                <h2>Your Categories</h2>
                <p>
                  {categories.length} categories · {totalFoodCount} food items
                </p>
              </div>

              <div className="categories-view-toggle">
                <button
                  type="button"
                  className={categoryViewMode === "grid" ? "active" : ""}
                  onClick={() => setCategoryViewMode("grid")}
                  aria-label="Grid view"
                  title="Grid view"
                >
                  <LayoutGrid size={17} />
                </button>

                <button
                  type="button"
                  className={categoryViewMode === "list" ? "active" : ""}
                  onClick={() => setCategoryViewMode("list")}
                  aria-label="List view"
                  title="List view"
                >
                  <List size={17} />
                </button>
              </div>
            </div>

            <div className="categories-toolbar">
              <div className="categories-search">
                <Search size={17} />

                <input
                  type="text"
                  placeholder="Search categories..."
                  value={categorySearch}
                  onChange={(event) => setCategorySearch(event.target.value)}
                />

                {categorySearch && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setCategorySearch("")}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <span className="categories-toolbar-count">
                {filteredCategories.length} results
              </span>
            </div>

            {categoryNotice && (
              <div className="categories-notice">
                <span>{categoryNotice}</span>

                <button
                  type="button"
                  onClick={() => setCategoryNotice("")}
                  aria-label="Dismiss notice"
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {categoryLoading ? (
              <div className="categories-empty">
                <div>
                  <Layers3 size={25} />
                </div>
                <strong>Loading categories...</strong>
                <span>Retrieving menu data from the database.</span>
              </div>
            ) : filteredCategories.length > 0 ? (
              categoryViewMode === "grid" ? (
                <div className="categories-card-grid">
                  {filteredCategories.map((category) => {
                    const categoryItems = getCategoryItems(category.id);
                    const available = getCategoryAvailableCount(category.id);

                    return (
                      <article
                        className="categories-card"
                        key={category.id}
                      >
                        <button
                          type="button"
                          className="categories-card-main"
                          onClick={() => openCategory(category)}
                        >
                          <div className="categories-card-top">
                            <CategoryThumbnail image={category.image} />

                            <span className="categories-card-count">
                              {categoryItems.length}{" "}
                              {categoryItems.length === 1 ? "item" : "items"}
                            </span>
                          </div>

                          <div className="categories-card-info">
                            <h3>{category.name}</h3>
                            <p>
                              {category.description ||
                                "Manage the food items in this category."}
                            </p>
                          </div>

                          <div className="categories-card-footer">
                            <span>
                              <span className="categories-card-dot" />
                              {available} available
                            </span>

                            <span className="categories-card-open">
                              View items
                              <ChevronDown size={15} />
                            </span>
                          </div>
                        </button>

                        <div className="categories-card-actions">
                          <button
                            type="button"
                            onClick={() => openEditCategory(category)}
                            aria-label={`Edit ${category.name}`}
                            title="Edit category"
                          >
                            <Pencil size={14} />
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteCategory(category)}
                            aria-label={`Delete ${category.name}`}
                            title="Delete category"
                          >
                            <Trash2 size={14} />
                            Delete
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="categories-table-wrap">
                  <table className="categories-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Food Items</th>
                        <th>Available</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredCategories.map((category) => {
                        const categoryItems = getCategoryItems(category.id);
                        const available = getCategoryAvailableCount(category.id);

                        return (
                          <tr key={category.id}>
                            <td data-label="Category">
                              <button
                                type="button"
                                className="categories-table-name"
                                onClick={() => openCategory(category)}
                              >
                                <CategoryThumbnail
                                  image={category.image}
                                  className="categories-table-thumbnail"
                                />

                                <span>
                                  <strong>{category.name}</strong>
                                  <small>
                                    {category.description || "No description"}
                                  </small>
                                </span>
                              </button>
                            </td>

                            <td data-label="Food Items">
                              {categoryItems.length} items
                            </td>

                            <td data-label="Available">
                              {available} available
                            </td>

                            <td data-label="Actions">
                              <div className="categories-table-actions">
                                <button
                                  type="button"
                                  onClick={() => openEditCategory(category)}
                                  title="Edit category"
                                  aria-label={`Edit ${category.name}`}
                                >
                                  <Pencil size={15} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => deleteCategory(category)}
                                  title="Delete category"
                                  aria-label={`Delete ${category.name}`}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="categories-empty">
                <div>
                  <Layers3 size={25} />
                </div>
                <strong>No categories found</strong>
                <span>
                  Try another search or create a new category.
                </span>
                <button type="button" onClick={openAddCategory}>
                  <Plus size={15} />
                  Add Category
                </button>
              </div>
            )}
          </section>
        )}

        {pageMode === "foods" && selectedCategoryData && (
          <section className="categories-main-section">
            <div className="categories-breadcrumb">
              <button
                type="button"
                onClick={backToCategories}
              >
                <ArrowLeft size={16} />
                All Categories
              </button>

              <span>/</span>
              <strong>{selectedCategoryData.name}</strong>
            </div>

            <div className="categories-section-heading">
              <div>
                <h2>{selectedCategoryData.name}</h2>
                <p>
                  {selectedCategoryData.description ||
                    "Manage the food items in this category."}
                </p>
              </div>

              <div className="categories-view-toggle">
                <button
                  type="button"
                  className={foodViewMode === "grid" ? "active" : ""}
                  onClick={() => setFoodViewMode("grid")}
                  aria-label="Grid view"
                  title="Grid view"
                >
                  <LayoutGrid size={17} />
                </button>

                <button
                  type="button"
                  className={foodViewMode === "list" ? "active" : ""}
                  onClick={() => setFoodViewMode("list")}
                  aria-label="List view"
                  title="List view"
                >
                  <List size={17} />
                </button>
              </div>
            </div>

            <div className="categories-toolbar">
              <div className="categories-search">
                <Search size={17} />

                <input
                  type="text"
                  placeholder={`Search ${selectedCategoryData.name.toLowerCase()}...`}
                  value={foodSearch}
                  onChange={(event) => setFoodSearch(event.target.value)}
                />

                {foodSearch && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setFoodSearch("")}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <span className="categories-toolbar-count">
                {filteredFoods.length}{" "}
                {filteredFoods.length === 1 ? "food item" : "food items"}
              </span>
            </div>

            {categoryNotice && (
              <div className="categories-notice">
                <span>{categoryNotice}</span>

                <button
                  type="button"
                  onClick={() => setCategoryNotice("")}
                  aria-label="Dismiss notice"
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {filteredFoods.length > 0 ? (
              foodViewMode === "grid" ? (
                <div className="categories-food-grid">
                  {filteredFoods.map((item) => (
                    <article
                      className="categories-food-card"
                      key={item.id}
                    >
                      <div className="categories-food-card-top">
                        <FoodThumbnail image={item.image} />

                        <button
                          type="button"
                          className={`categories-availability ${
                            item.available ? "available" : "unavailable"
                          }`}
                          onClick={() => toggleFoodAvailability(item)}
                        >
                          <span />
                          {item.available ? "Available" : "Unavailable"}
                        </button>
                      </div>

                      <div className="categories-food-info">
                        <h3>{item.name}</h3>
                        <p>
                          {item.description || "No description provided."}
                        </p>
                      </div>

                      <div className="categories-food-meta">
                        <strong>₱{Number(item.price).toFixed(2)}</strong>

                        <span>
                          <Package size={13} />
                          {item.recipe.length} ingredients
                        </span>
                      </div>

                      <div className="categories-food-actions">
                        <button
                          type="button"
                          onClick={() => openFoodDetails(item)}
                        >
                          <Eye size={14} />
                          Recipe
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditFood(item)}
                        >
                          <Pencil size={14} />
                          Edit
                        </button>

                        <button
                          type="button"
                          className="categories-food-delete"
                          onClick={() => deleteFood(item)}
                          aria-label={`Delete ${item.name}`}
                          title="Delete food"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="categories-table-wrap">
                  <table className="categories-table categories-food-table">
                    <thead>
                      <tr>
                        <th>Food Item</th>
                        <th>Selling Price</th>
                        <th>Ingredients</th>
                        <th>Availability</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredFoods.map((item) => (
                        <tr key={item.id}>
                          <td data-label="Food Item">
                            <div className="categories-table-name">
                              <FoodThumbnail
                                image={item.image}
                                className="categories-table-thumbnail"
                              />

                              <span>
                                <strong>{item.name}</strong>
                                <small>
                                  {item.description || "No description"}
                                </small>
                              </span>
                            </div>
                          </td>

                          <td data-label="Selling Price">
                            <strong className="categories-table-price">
                              ₱{Number(item.price).toFixed(2)}
                            </strong>
                          </td>

                          <td data-label="Ingredients">
                            {item.recipe.length} ingredients
                          </td>

                          <td data-label="Availability">
                            <button
                              type="button"
                              className={`categories-availability ${
                                item.available ? "available" : "unavailable"
                              }`}
                              onClick={() => toggleFoodAvailability(item)}
                            >
                              <span />
                              {item.available ? "Available" : "Unavailable"}
                            </button>
                          </td>

                          <td data-label="Actions">
                            <div className="categories-table-actions">
                              <button
                                type="button"
                                onClick={() => openFoodDetails(item)}
                                title="View recipe"
                                aria-label={`View ${item.name} recipe`}
                              >
                                <Eye size={15} />
                              </button>

                              <button
                                type="button"
                                onClick={() => openEditFood(item)}
                                title="Edit food"
                                aria-label={`Edit ${item.name}`}
                              >
                                <Pencil size={15} />
                              </button>

                              <button
                                type="button"
                                onClick={() => deleteFood(item)}
                                title="Delete food"
                                aria-label={`Delete ${item.name}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="categories-empty">
                <div>
                  <Utensils size={25} />
                </div>
                <strong>No food items found</strong>
                <span>
                  Add a food item to start building this category.
                </span>
                <button type="button" onClick={openAddFood}>
                  <Plus size={15} />
                  Add Food
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      {categoryModal && (
        <div
          className="categories-modal-overlay"
          onClick={closeCategoryModal}
        >
          <section
            className="categories-modal categories-category-modal"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="categories-modal-header">
              <div>
                <span>CATEGORY MANAGEMENT</span>
                <h2>
                  {categoryModal === "add"
                    ? "Add Category"
                    : "Edit Category"}
                </h2>
              </div>

              <button
                type="button"
                className="categories-modal-close"
                onClick={closeCategoryModal}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            <form
              className="categories-form"
              onSubmit={handleSaveCategory}
            >
              <label className="categories-field-label">
                Category Name
              </label>

              <input
                className="categories-input"
                type="text"
                placeholder="e.g. Sisig, Sides, Drinks"
                value={categoryForm.name}
                onChange={(event) => {
                  setCategoryForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }));
                  setCategoryError("");
                }}
                autoFocus
              />

              <label className="categories-field-label">
                Description
                <span>Optional</span>
              </label>

              <textarea
                className="categories-input categories-textarea"
                placeholder="Briefly describe this category"
                value={categoryForm.description}
                onChange={(event) =>
                  setCategoryForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                rows={2}
              />

              {categoryError && (
                <p className="categories-form-error">
                  {categoryError}
                </p>
              )}

              <div className="categories-modal-actions">
                <button
                  type="button"
                  className="categories-modal-cancel"
                  onClick={closeCategoryModal}
                  disabled={categorySaving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="categories-modal-primary"
                  disabled={categorySaving}
                >
                  {categorySaving
                    ? "Saving..."
                    : categoryModal === "add"
                    ? "Add Category"
                    : "Save Changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {foodModal && (
        <div
          className="categories-modal-overlay"
          onClick={closeFoodModal}
        >
          <section
            className="categories-modal categories-food-modal"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="categories-modal-header">
              <div>
                <span>FOOD ITEM MANAGEMENT</span>
                <h2>
                  {foodModal === "details"
                    ? "Food Recipe"
                    : foodModal === "edit"
                    ? "Edit Food"
                    : "Add New Food"}
                </h2>
              </div>

              <button
                type="button"
                className="categories-modal-close"
                onClick={closeFoodModal}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            {foodModal === "details" && selectedFood && (
              <div className="categories-recipe-details">
                <div className="categories-recipe-food">
                  <FoodThumbnail
                    image={selectedFood.image}
                    className="categories-recipe-thumbnail"
                  />

                  <div>
                    <h3>{selectedFood.name}</h3>
                    <span>
                      {getCategoryName(selectedFood.categoryId)}
                    </span>
                  </div>

                  <strong>
                    ₱{Number(selectedFood.price).toFixed(2)}
                  </strong>
                </div>

                <div className="categories-recipe-heading">
                  <div>
                    <h3>Required Ingredients</h3>
                    <p>Quantities needed for one serving</p>
                  </div>

                  <span>
                    {selectedFood.recipe.length} items
                  </span>
                </div>

                <div className="categories-recipe-list">
                  {selectedFood.recipe.length > 0 ? (
                    selectedFood.recipe.map((line, index) => (
                      <div
                        className="categories-recipe-line"
                        key={`${line.inventoryItemId}-${index}`}
                      >
                        <div className="categories-recipe-line-icon">
                          <Package size={15} />
                        </div>

                        <span>
                          {line.ingredientName ||
                            getIngredient(line.inventoryItemId)?.name ||
                            "Unknown ingredient"}
                        </span>

                        <strong>
                          {line.quantity} {line.unit}
                        </strong>
                      </div>
                    ))
                  ) : (
                    <div className="categories-empty">
                      <div>
                        <Package size={23} />
                      </div>
                      <strong>No recipe ingredients yet</strong>
                      <span>
                        Edit this food item after adding ingredients in Stocks.
                      </span>
                    </div>
                  )}
                </div>

                <div className="categories-recipe-note">
                  <Check size={15} />
                  <p>
                    Ingredient quantities are stored per serving. The POS
                    can use this recipe for stock deduction when an order
                    is completed.
                  </p>
                </div>

                <button
                  type="button"
                  className="categories-modal-primary categories-recipe-done"
                  onClick={closeFoodModal}
                >
                  Done
                </button>
              </div>
            )}

            {(foodModal === "add" || foodModal === "edit") && (
              <form
                className="categories-form"
                onSubmit={handleSaveFood}
              >
                <div className="categories-form-row">
                  <div>
                    <label className="categories-field-label">
                      Food Name
                    </label>

                    <input
                      className="categories-input"
                      type="text"
                      placeholder="e.g. Sisig Rice Meal"
                      value={foodForm.name}
                      onChange={(event) =>
                        handleFoodFormChange("name", event.target.value)
                      }
                      maxLength={150}
                      required
                    />
                  </div>

                  <div>
                    <label className="categories-field-label">
                      Category
                    </label>

                    <div className="categories-input-select">
                      <select
                        className="categories-input"
                        value={foodForm.categoryId}
                        onChange={(event) =>
                          handleFoodFormChange(
                            "categoryId",
                            event.target.value
                          )
                        }
                        required
                      >
                        {categories.map((category) => (
                          <option
                            key={category.id}
                            value={category.id}
                          >
                            {category.name}
                          </option>
                        ))}
                      </select>

                      <ChevronDown size={15} />
                    </div>
                  </div>
                </div>

                <label className="categories-field-label">
                  Description
                </label>

                <textarea
                  className="categories-input categories-textarea"
                  placeholder="Short description of the food item"
                  value={foodForm.description}
                  onChange={(event) =>
                    handleFoodFormChange(
                      "description",
                      event.target.value
                    )
                  }
                  rows={2}
                />

                <div className="categories-upload-section">
                  <div className="categories-upload-heading">
                    <label className="categories-field-label">
                      Food Image
                    </label>
                    <span>Optional</span>
                  </div>

                  <div className="categories-upload-box">
                    <FoodThumbnail
                      image={activeFoodImage}
                      className="categories-upload-preview"
                    />

                    <div className="categories-upload-info">
                      <strong>
                        {foodImageFile
                          ? foodImageFile.name
                          : activeFoodImage
                          ? "Current image selected"
                          : "Default food icon"}
                      </strong>

                      <span>
                        {activeFoodImage
                          ? "Your food photo will be displayed."
                          : "Upload a food photo or keep the default icon."}
                      </span>
                    </div>

                    <div className="categories-upload-actions">
                      <label
                        htmlFor="categories-food-image"
                        className="categories-upload-button"
                      >
                        <ImagePlus size={14} />
                        Choose Image
                      </label>

                      {activeFoodImage && (
                        <button
                          type="button"
                          className="categories-remove-image"
                          onClick={handleRemoveFoodImage}
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <input
                      id="categories-food-image"
                      className="categories-file-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFoodImageChange}
                    />
                  </div>

                  <span className="categories-upload-hint">
                    JPG, PNG, or WebP · Maximum 5 MB
                  </span>
                </div>

                <div className="categories-form-row categories-price-availability">
                  <div>
                    <label className="categories-field-label">
                      Selling Price
                    </label>

                    <div className="categories-price-input">
                      <span>₱</span>

                      <input
                        type="number"
                        min="0"
                        max="99999999.99"
                        step="0.01"
                        placeholder="0.00"
                        value={foodForm.price}
                        onChange={(event) =>
                          handleFoodFormChange(
                            "price",
                            event.target.value
                          )
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="categories-availability-field">
                    <label className="categories-field-label">
                      Availability
                    </label>

                    <button
                      type="button"
                      className={`categories-availability-control ${
                        foodForm.available ? "active" : ""
                      }`}
                      onClick={() =>
                        handleFoodFormChange(
                          "available",
                          !foodForm.available
                        )
                      }
                      role="switch"
                      aria-checked={foodForm.available}
                    >
                      <span />
                      {foodForm.available
                        ? "Available"
                        : "Unavailable"}
                    </button>
                  </div>
                </div>

                <div className="categories-form-divider" />

                <div className="categories-ingredients-heading">
                  <div>
                    <h3>Required Ingredients</h3>
                    <p>Set the quantity used for one serving.</p>
                  </div>

                  <span>
                    {foodForm.recipe.length} ingredients
                  </span>
                </div>

                {inventoryItems.length === 0 && (
                  <div className="categories-notice">
                    <span>
                      No inventory ingredients are registered yet. Add
                      ingredients in Stocks before assigning a recipe.
                      You can still save this food item without a recipe.
                    </span>
                  </div>
                )}

                <div className="categories-ingredient-list">
                  {foodForm.recipe.map((line, index) => {
                    const ingredient = getIngredient(
                      line.inventoryItemId
                    );

                    return (
                      <div
                        className="categories-ingredient-row"
                        key={index}
                      >
                        <div className="categories-ingredient-select">
                          <select
                            value={line.inventoryItemId}
                            onChange={(event) =>
                              handleRecipeChange(
                                index,
                                "inventoryItemId",
                                event.target.value
                              )
                            }
                            aria-label="Select ingredient"
                          >
                            <option value="">
                              Select ingredient
                            </option>

                            {inventoryItems.map((option) => (
                              <option
                                key={option.id}
                                value={option.id}
                              >
                                {option.name} ({option.unit})
                              </option>
                            ))}
                          </select>

                          <ChevronDown size={14} />
                        </div>

                        <div className="categories-ingredient-quantity">
                          <input
                            type="number"
                            min="0.001"
                            max="999999999"
                            step="any"
                            placeholder="Qty"
                            value={line.quantity}
                            onChange={(event) =>
                              handleRecipeChange(
                                index,
                                "quantity",
                                event.target.value
                              )
                            }
                            aria-label="Ingredient quantity"
                          />

                          <span>{ingredient?.unit || "unit"}</span>
                        </div>

                        <button
                          type="button"
                          className="categories-remove-ingredient"
                          onClick={() => removeRecipeLine(index)}
                          aria-label="Remove ingredient"
                          title="Remove ingredient"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className="categories-add-ingredient"
                  onClick={addRecipeLine}
                  disabled={inventoryItems.length === 0}
                >
                  <Plus size={15} />
                  Add Ingredient
                </button>

                <div className="categories-recipe-note">
                  <Check size={15} />
                  <p>
                    Ingredient quantities are stored per serving. These
                    recipes will be used by the POS for stock deduction
                    after completed orders.
                  </p>
                </div>

                {foodError && (
                  <p className="categories-form-error" role="alert">
                    {foodError}
                  </p>
                )}

                <div className="categories-modal-actions">
                  <button
                    type="button"
                    className="categories-modal-cancel"
                    onClick={closeFoodModal}
                    disabled={foodSaving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="categories-modal-primary"
                    disabled={foodSaving}
                  >
                    {foodSaving
                      ? "Saving..."
                      : foodModal === "add"
                      ? "Add Food"
                      : "Save Changes"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default Categories;