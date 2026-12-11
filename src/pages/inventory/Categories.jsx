import { useEffect, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/Categories.css";
import "../../pages-css/ExtraRecipeEditor.css";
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
  Tag,
  CopyPlus,
  RotateCcw,
} from "lucide-react";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

const CATEGORIES_API_URL = `${API_BASE_URL}/api/categories`;
const MENU_ITEMS_API_URL = `${API_BASE_URL}/api/menu-items`;
const INVENTORY_ITEMS_API_URL = `${API_BASE_URL}/api/inventory-items`;
const MENU_ITEM_EXTRAS_API_URL = `${API_BASE_URL}/api/menu-item-extras`;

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

const emptyExtraForm = {
  name: "",
  price: "0.00",
  sortOrder: "0",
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

const toBoolean = (value) => {
  return value !== false && value !== 0 && value !== "0";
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

const mapExtra = (extra) => ({
  id: String(extra.id),
  menuItemId: String(extra.menuItemId),
  name: extra.name,
  price: Number(extra.price || 0),
  isActive: toBoolean(extra.isActive ?? extra.is_active ?? true),
  sortOrder: Number(extra.sortOrder ?? extra.sort_order ?? 0),
  ingredients: Array.isArray(extra.ingredients)
    ? extra.ingredients.map((line) => ({
        id: String(line.id),
        inventoryItemId: String(line.inventoryItemId),
        ingredientName: line.ingredientName,
        unit: line.unit,
        quantity: Number(line.quantity || 0),
        isActive: toBoolean(line.isActive ?? true),
      }))
    : [],
});

const mapMenuItem = (item) => ({
  id: String(item.id),
  sku: item.sku || "",
  name: item.name,
  categoryId: String(item.categoryId),
  description: item.description || "",
  price: Number(item.price),
  available: toBoolean(item.isAvailable),
  imagePath: item.imagePath || null,
  image: getImageUrl(item.imagePath || ""),
  recipe: (item.recipe || []).map((line) => ({
    inventoryItemId: String(line.inventoryItemId),
    ingredientName: line.ingredientName,
    unit: line.unit,
    quantity: Number(line.quantity),
  })),
  extras: Array.isArray(item.extras)
    ? item.extras.map(mapExtra)
    : [],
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

  const [foodExtras, setFoodExtras] = useState([]);
  const [extrasLoading, setExtrasLoading] = useState(false);
  const [extraForm, setExtraForm] = useState(emptyExtraForm);
  const [extraFormError, setExtraFormError] = useState("");
  const [extraSaving, setExtraSaving] = useState(false);
  const [editingExtraId, setEditingExtraId] = useState(null);
  const [editingExtraForm, setEditingExtraForm] = useState(emptyExtraForm);
  const [editingExtraRecipeId, setEditingExtraRecipeId] = useState(null);
  const [editingExtraRecipe, setEditingExtraRecipe] = useState([]);

  const [assignExtraToOtherItems, setAssignExtraToOtherItems] = useState(false);
  const [selectedExtraTargetIds, setSelectedExtraTargetIds] = useState([]);

  useEffect(() => {
    if (!foodImageFile) {
      setFoodImagePreview("");
      return undefined;
    }

    const previewUrl = URL.createObjectURL(foodImageFile);
    setFoodImagePreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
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

        const [categoryData, menuData, inventoryData] = await Promise.all([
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
        setInventoryItems(inventoryData.items.map(mapInventoryItem));
      } catch (error) {
        if (!active || controller.signal.aborted) return;

        setCategoryLoadError(
          error instanceof Error
            ? error.message
            : "Unable to retrieve menu data."
        );
      } finally {
        if (active) setCategoryLoading(false);
      }
    };

    loadData();

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadData]);

  useEffect(() => {
    if (foodModal !== "edit" || !selectedFood?.id) {
      setFoodExtras([]);
      setExtrasLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    const loadFoodExtras = async () => {
      setExtrasLoading(true);
      setExtraFormError("");
      setEditingExtraId(null);

      try {
        const response = await fetch(
          `${MENU_ITEM_EXTRAS_API_URL}/${selectedFood.id}`,
          {
            credentials: "include",
            signal: controller.signal,
          }
        );

        const data = await readApiResponse(response);
        if (!active) return;

        const mappedExtras = (data.extras || []).map(mapExtra);
        setFoodExtras(mappedExtras);
        setMenuItems((current) =>
          current.map((item) =>
            item.id === selectedFood.id
              ? {
                  ...item,
                  extras: mappedExtras.filter((extra) => extra.isActive),
                }
              : item
          )
        );
      } catch (error) {
        if (!active || controller.signal.aborted) return;

        setExtraFormError(
          error instanceof Error
            ? error.message
            : "Unable to load menu item extras."
        );
      } finally {
        if (active) setExtrasLoading(false);
      }
    };

    loadFoodExtras();

    return () => {
      active = false;
      controller.abort();
    };
  }, [foodModal, selectedFood?.id]);

  const selectedCategoryData = categories.find(
    (category) => category.id === selectedCategoryId
  );

  const getCategoryName = (categoryId) =>
    categories.find((category) => category.id === String(categoryId))?.name ||
    "Uncategorized";

  const getIngredient = (ingredientId) =>
    inventoryItems.find((ingredient) => ingredient.id === String(ingredientId));

  const getCategoryItems = (categoryId) =>
    menuItems.filter((item) => item.categoryId === String(categoryId));

  const getCategoryAvailableCount = (categoryId) =>
    getCategoryItems(categoryId).filter((item) => item.available).length;

  const filteredCategories = categories.filter((category) => {
    const query = categorySearch.toLowerCase();
    return (
      category.name.toLowerCase().includes(query) ||
      category.description.toLowerCase().includes(query)
    );
  });

  const filteredFoods = menuItems.filter((item) => {
    const matchesCategory = item.categoryId === selectedCategoryId;
    const query = foodSearch.toLowerCase();
    const matchesSearch =
      item.name.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  const activeExtrasCount = foodExtras.filter((extra) => extra.isActive).length;
  const otherMenuItems = menuItems.filter(
    (item) => item.id !== selectedFood?.id
  );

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
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        }
      );

      const data = await readApiResponse(response);
      const savedCategory = mapCategory(data.category);

      if (isAdding) {
        setCategories((current) => [...current, savedCategory]);
      } else {
        setCategories((current) =>
          current.map((category) =>
            category.id === selectedCategory.id ? savedCategory : category
          )
        );
      }

      closeCategoryModal();
    } catch (error) {
      setCategoryError(
        error instanceof Error ? error.message : "Unable to save category."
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

    if (!window.confirm(`Are you sure you want to delete "${category.name}"?`)) {
      return;
    }

    try {
      setCategoryNotice("");
      const response = await fetch(`${CATEGORIES_API_URL}/${category.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      await readApiResponse(response);
      setCategories((current) =>
        current.filter((item) => item.id !== category.id)
      );
    } catch (error) {
      setCategoryNotice(
        error instanceof Error ? error.message : "Unable to delete category."
      );
    }
  };

  const resetExtraEditor = () => {
    setExtraForm(emptyExtraForm);
    setExtraFormError("");
    setEditingExtraId(null);
    setEditingExtraForm(emptyExtraForm);
    setEditingExtraRecipeId(null);
    setEditingExtraRecipe([]);
    setAssignExtraToOtherItems(false);
    setSelectedExtraTargetIds([]);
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
    setFoodExtras([]);
    resetExtraEditor();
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
    setFoodExtras([]);
    resetExtraEditor();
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
    setFoodExtras([]);
    setExtrasLoading(false);
    resetExtraEditor();
  };

  const openFoodExtras = (item) => {
    openEditFood(item);
  };

  const handleFoodFormChange = (field, value) => {
    setFoodForm((current) => ({ ...current, [field]: value }));
    setFoodError("");
  };

  const handleFoodImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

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
    setFoodForm((current) => ({ ...current, image: "" }));
    setRemoveFoodImage(foodModal === "edit");
  };

  const handleRecipeChange = (index, field, value) => {
    setFoodForm((current) => ({
      ...current,
      recipe: current.recipe.map((line, lineIndex) =>
        lineIndex === index ? { ...line, [field]: value } : line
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
        { inventoryItemId: "", quantity: "" },
      ],
    }));
    setFoodError("");
  };

  const removeRecipeLine = (index) => {
    setFoodForm((current) => ({
      ...current,
      recipe: current.recipe.filter((_, lineIndex) => lineIndex !== index),
    }));
    setFoodError("");
  };

  const refreshFoodExtras = async (menuItemId) => {
    const response = await fetch(
      `${MENU_ITEM_EXTRAS_API_URL}/${menuItemId}`,
      { credentials: "include" }
    );
    const data = await readApiResponse(response);
    const mappedExtras = (data.extras || []).map(mapExtra);

    setFoodExtras(mappedExtras);
    setMenuItems((current) =>
      current.map((item) =>
        item.id === String(menuItemId)
          ? {
              ...item,
              extras: mappedExtras.filter((extra) => extra.isActive),
            }
          : item
      )
    );

    return mappedExtras;
  };

  const toggleExtraRecipeEditor = (extra) => {
    if (editingExtraRecipeId === extra.id) {
      setEditingExtraRecipeId(null);
      setEditingExtraRecipe([]);
      setExtraFormError("");
      return;
    }

    setEditingExtraId(null);
    setEditingExtraForm(emptyExtraForm);
    setEditingExtraRecipeId(extra.id);
    setEditingExtraRecipe(
      (extra.ingredients || []).map((line) => ({
        inventoryItemId: String(line.inventoryItemId),
        quantity: String(line.quantity),
      }))
    );
    setExtraFormError("");
  };

  const handleExtraRecipeChange = (index, field, value) => {
    setEditingExtraRecipe((current) =>
      current.map((line, lineIndex) =>
        lineIndex === index ? { ...line, [field]: value } : line
      )
    );
    setExtraFormError("");
  };

  const addExtraRecipeLine = () => {
    if (inventoryItems.length === 0) {
      setExtraFormError("Add active inventory ingredients in Stocks first.");
      return;
    }

    setEditingExtraRecipe((current) => [
      ...current,
      { inventoryItemId: "", quantity: "" },
    ]);
    setExtraFormError("");
  };

  const removeExtraRecipeLine = (index) => {
    setEditingExtraRecipe((current) =>
      current.filter((_, lineIndex) => lineIndex !== index)
    );
    setExtraFormError("");
  };

  const handleSaveExtraRecipe = async (extraId) => {
    setExtraFormError("");

    const recipe = [];

    for (const line of editingExtraRecipe) {
      const inventoryItemId = String(line.inventoryItemId || "");
      const ingredient = inventoryItems.find(
        (item) => item.id === inventoryItemId
      );
      const quantity = Number(line.quantity);

      if (!ingredient) {
        setExtraFormError("Choose a valid inventory ingredient for every recipe line.");
        return;
      }

      if (
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        quantity > 999999999.999 ||
        Math.abs(quantity * 1000 - Math.round(quantity * 1000)) >= 0.000001
      ) {
        setExtraFormError("Ingredient quantities must be greater than zero with up to three decimal places.");
        return;
      }

      recipe.push({ inventoryItemId, quantity });
    }

    const ingredientIds = recipe.map((line) => line.inventoryItemId);
    if (new Set(ingredientIds).size !== ingredientIds.length) {
      setExtraFormError("Each ingredient can only appear once in an extra recipe.");
      return;
    }

    setExtraSaving(true);

    try {
      const response = await fetch(
        `${MENU_ITEM_EXTRAS_API_URL}/${extraId}/recipe`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ recipe }),
        }
      );

      const data = await readApiResponse(response);
      await refreshFoodExtras(selectedFood.id);
      setEditingExtraRecipeId(null);
      setEditingExtraRecipe([]);
      setExtraFormError(data.message || "Extra ingredient recipe saved successfully.");
    } catch (error) {
      setExtraFormError(
        error instanceof Error
          ? error.message
          : "Unable to save the extra ingredient recipe."
      );
    } finally {
      setExtraSaving(false);
    }
  };

  const handleExtraFormChange = (field, value) => {
    setExtraForm((current) => ({ ...current, [field]: value }));
    setExtraFormError("");
  };

  const validateExtraForm = (form) => {
    const name = form.name.trim();
    const price = Number(form.price);
    const sortOrder = form.sortOrder === "" ? 0 : Number(form.sortOrder);

    if (!name) {
      return { error: "Please enter an extra name." };
    }

    if (name.length > 100) {
      return { error: "Extra name cannot exceed 100 characters." };
    }

    if (
      form.price === "" ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 99999999.99 ||
      Math.abs(price * 100 - Math.round(price * 100)) >= 0.000001
    ) {
      return {
        error: "Please enter a valid price with up to two decimal places.",
      };
    }

    if (
      !Number.isInteger(sortOrder) ||
      sortOrder < 0 ||
      sortOrder > 65535
    ) {
      return {
        error: "Display order must be a whole number between 0 and 65535.",
      };
    }

    return { data: { name, price, sortOrder } };
  };

  const handleAddMenuItemExtra = async () => {
    setExtraFormError("");

    if (!selectedFood?.id) {
      setExtraFormError("Save this food item before adding extras.");
      return;
    }

    const validation = validateExtraForm(extraForm);
    if (validation.error) {
      setExtraFormError(validation.error);
      return;
    }

    const menuItemIds = [
      selectedFood.id,
      ...(assignExtraToOtherItems ? selectedExtraTargetIds : []),
    ];
    const uniqueMenuItemIds = [...new Set(menuItemIds)];
    const isBulkAssignment = uniqueMenuItemIds.length > 1;
    const payload = isBulkAssignment
      ? { menuItemIds: uniqueMenuItemIds, ...validation.data }
      : { menuItemId: selectedFood.id, ...validation.data };

    setExtraSaving(true);

    try {
      const response = await fetch(
        isBulkAssignment
          ? `${MENU_ITEM_EXTRAS_API_URL}/bulk`
          : MENU_ITEM_EXTRAS_API_URL,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        }
      );

      await readApiResponse(response);
      await refreshFoodExtras(selectedFood.id);
      setExtraForm(emptyExtraForm);
      setAssignExtraToOtherItems(false);
      setSelectedExtraTargetIds([]);

      setExtraFormError(
        isBulkAssignment
          ? `Extra assigned to ${uniqueMenuItemIds.length} menu items. You can edit each item's price separately.`
          : "Extra added successfully."
      );
    } catch (error) {
      setExtraFormError(
        error instanceof Error ? error.message : "Unable to add menu item extra."
      );
    } finally {
      setExtraSaving(false);
    }
  };

  const openEditExtra = (extra) => {
    setEditingExtraRecipeId(null);
    setEditingExtraRecipe([]);
    setEditingExtraId(extra.id);
    setEditingExtraForm({
      name: extra.name,
      price: String(extra.price),
      sortOrder: String(extra.sortOrder),
    });
    setExtraFormError("");
  };

  const handleEditingExtraChange = (field, value) => {
    setEditingExtraForm((current) => ({ ...current, [field]: value }));
    setExtraFormError("");
  };

  const handleUpdateExtra = async (extraId) => {
    setExtraFormError("");
    const validation = validateExtraForm(editingExtraForm);

    if (validation.error) {
      setExtraFormError(validation.error);
      return;
    }

    setExtraSaving(true);

    try {
      const response = await fetch(`${MENU_ITEM_EXTRAS_API_URL}/${extraId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(validation.data),
      });

      await readApiResponse(response);
      await refreshFoodExtras(selectedFood.id);
      setEditingExtraId(null);
      setEditingExtraForm(emptyExtraForm);
      setExtraFormError("Extra updated successfully.");
    } catch (error) {
      setExtraFormError(
        error instanceof Error ? error.message : "Unable to update menu item extra."
      );
    } finally {
      setExtraSaving(false);
    }
  };

  const handleRemoveExtra = async (extra) => {
    const confirmed = window.confirm(
      `Remove "${extra.name}" from ${selectedFood.name}? It will no longer appear in the POS, but existing orders will keep their saved details.`
    );
    if (!confirmed) return;

    setExtraFormError("");
    setExtraSaving(true);

    try {
      const response = await fetch(
        `${MENU_ITEM_EXTRAS_API_URL}/${extra.id}`,
        { method: "DELETE", credentials: "include" }
      );

      await readApiResponse(response);
      await refreshFoodExtras(selectedFood.id);

      if (editingExtraRecipeId === extra.id) {
        setEditingExtraRecipeId(null);
        setEditingExtraRecipe([]);
      }

      if (editingExtraId === extra.id) {
        setEditingExtraId(null);
        setEditingExtraForm(emptyExtraForm);
      }
    } catch (error) {
      setExtraFormError(
        error instanceof Error ? error.message : "Unable to remove this extra."
      );
    } finally {
      setExtraSaving(false);
    }
  };

  const handleReactivateExtra = async (extra) => {
    setExtraFormError("");
    setExtraSaving(true);

    try {
      const response = await fetch(
        `${MENU_ITEM_EXTRAS_API_URL}/${extra.id}/availability`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ active: true }),
        }
      );

      await readApiResponse(response);
      await refreshFoodExtras(selectedFood.id);
      setExtraFormError("Extra restored successfully.");
    } catch (error) {
      setExtraFormError(
        error instanceof Error ? error.message : "Unable to reactivate this extra."
      );
    } finally {
      setExtraSaving(false);
    }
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

      recipe.push({ inventoryItemId, quantity });
    }

    const ingredientIds = recipe.map((line) => line.inventoryItemId);
    if (new Set(ingredientIds).size !== ingredientIds.length) {
      setFoodError("Each ingredient should only appear once in the recipe.");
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

    if (foodImageFile) formData.append("image", foodImageFile);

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
        setMenuItems((current) => [...current, savedFood]);
      } else {
        setMenuItems((current) =>
          current.map((item) =>
            item.id === savedFood.id ? savedFood : item
          )
        );
      }

      closeFoodModal();
    } catch (error) {
      setFoodError(
        error instanceof Error ? error.message : "Unable to save food item."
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
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ available: nextAvailability }),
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
    if (!window.confirm(`Are you sure you want to remove "${item.name}" from the menu?`)) {
      return;
    }

    try {
      const response = await fetch(`${MENU_ITEMS_API_URL}/${item.id}`, {
        method: "DELETE",
        credentials: "include",
      });

      await readApiResponse(response);
      setMenuItems((current) => current.filter((food) => food.id !== item.id));
    } catch (error) {
      setCategoryNotice(
        error instanceof Error ? error.message : "Unable to remove food item."
      );
    }
  };

  const totalFoodCount = menuItems.length;
  const activeFoodImage = foodImagePreview || (!removeFoodImage ? foodForm.image : "");

  return (
    <div className="inventory-layout categories-layout">
      <InventoryBar activePage="Categories" />

      <main className="inventory-page categories-page">
        <header className="categories-header">
          <div>
            <span className="categories-eyebrow">INVENTORY MANAGEMENT</span>
            <h1>Categories</h1>
            <p>Organize your food items and manage their recipes.</p>
          </div>

          <button
            type="button"
            className="categories-header-button"
            onClick={pageMode === "categories" ? openAddCategory : openAddFood}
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
                <p>{categories.length} categories · {totalFoodCount} food items</p>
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
                <div><Layers3 size={25} /></div>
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
                      <article className="categories-card" key={category.id}>
                        <button
                          type="button"
                          className="categories-card-main"
                          onClick={() => openCategory(category)}
                        >
                          <div className="categories-card-top">
                            <CategoryThumbnail image={category.image} />
                            <span className="categories-card-count">
                              {categoryItems.length} {categoryItems.length === 1 ? "item" : "items"}
                            </span>
                          </div>
                          <div className="categories-card-info">
                            <h3>{category.name}</h3>
                            <p>{category.description || "Manage the food items in this category."}</p>
                          </div>
                          <div className="categories-card-footer">
                            <span>
                              <span className="categories-card-dot" />
                              {available} available
                            </span>
                            <span className="categories-card-open">
                              View items <ChevronDown size={15} />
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
                            <Pencil size={14} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCategory(category)}
                            aria-label={`Delete ${category.name}`}
                            title="Delete category"
                          >
                            <Trash2 size={14} /> Delete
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
                                <CategoryThumbnail image={category.image} className="categories-table-thumbnail" />
                                <span>
                                  <strong>{category.name}</strong>
                                  <small>{category.description || "No description"}</small>
                                </span>
                              </button>
                            </td>
                            <td data-label="Food Items">{categoryItems.length} items</td>
                            <td data-label="Available">{available} available</td>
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
                <div><Layers3 size={25} /></div>
                <strong>No categories found</strong>
                <span>Try another search or create a new category.</span>
                <button type="button" onClick={openAddCategory}>
                  <Plus size={15} /> Add Category
                </button>
              </div>
            )}
          </section>
        )}

        {pageMode === "foods" && selectedCategoryData && (
          <section className="categories-main-section">
            <div className="categories-breadcrumb">
              <button type="button" onClick={backToCategories}>
                <ArrowLeft size={16} /> All Categories
              </button>
              <span>/</span>
              <strong>{selectedCategoryData.name}</strong>
            </div>

            <div className="categories-section-heading">
              <div>
                <h2>{selectedCategoryData.name}</h2>
                <p>{selectedCategoryData.description || "Manage the food items in this category."}</p>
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
                {filteredFoods.length} {filteredFoods.length === 1 ? "food item" : "food items"}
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
                    <article className="categories-food-card" key={item.id}>
                      <div className="categories-food-card-top">
                        <FoodThumbnail image={item.image} />
                        <button
                          type="button"
                          className={`categories-availability ${item.available ? "available" : "unavailable"}`}
                          onClick={() => toggleFoodAvailability(item)}
                        >
                          <span /> {item.available ? "Available" : "Unavailable"}
                        </button>
                      </div>

                      <div className="categories-food-info">
                        <h3>{item.name}</h3>
                        <p>{item.description || "No description provided."}</p>
                      </div>

                      <div className="categories-food-meta">
                        <strong>₱{Number(item.price).toFixed(2)}</strong>
                        <span><Package size={13} /> {item.recipe.length} ingredients</span>
                        {item.extras.length > 0 && (
                          <span><Tag size={13} /> {item.extras.length} extras</span>
                        )}
                      </div>

                      <div className="categories-food-actions">
                        <button type="button" onClick={() => openFoodDetails(item)}>
                          <Eye size={14} /> Recipe
                        </button>
                        <button type="button" onClick={() => openFoodExtras(item)}>
                          <Tag size={14} /> Extras
                        </button>
                        <button type="button" onClick={() => openEditFood(item)}>
                          <Pencil size={14} /> Edit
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
                              <FoodThumbnail image={item.image} className="categories-table-thumbnail" />
                              <span>
                                <strong>{item.name}</strong>
                                <small>{item.description || "No description"}</small>
                              </span>
                            </div>
                          </td>
                          <td data-label="Selling Price">
                            <strong className="categories-table-price">₱{Number(item.price).toFixed(2)}</strong>
                          </td>
                          <td data-label="Ingredients">
                            {item.recipe.length} ingredients
                            {item.extras.length > 0 && ` · ${item.extras.length} extras`}
                          </td>
                          <td data-label="Availability">
                            <button
                              type="button"
                              className={`categories-availability ${item.available ? "available" : "unavailable"}`}
                              onClick={() => toggleFoodAvailability(item)}
                            >
                              <span /> {item.available ? "Available" : "Unavailable"}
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
                                onClick={() => openFoodExtras(item)}
                                title="Manage extras"
                                aria-label={`Manage ${item.name} extras`}
                              >
                                <Tag size={15} />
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
                <div><Utensils size={25} /></div>
                <strong>No food items found</strong>
                <span>Add a food item to start building this category.</span>
                <button type="button" onClick={openAddFood}>
                  <Plus size={15} /> Add Food
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      {categoryModal && (
        <div className="categories-modal-overlay" onClick={closeCategoryModal}>
          <section
            className="categories-modal categories-category-modal"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="categories-modal-header">
              <div>
                <span>CATEGORY MANAGEMENT</span>
                <h2>{categoryModal === "add" ? "Add Category" : "Edit Category"}</h2>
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

            <form className="categories-form" onSubmit={handleSaveCategory}>
              <label className="categories-field-label">Category Name</label>
              <input
                className="categories-input"
                type="text"
                placeholder="e.g. Sisig, Sides, Drinks"
                value={categoryForm.name}
                onChange={(event) => {
                  setCategoryForm((current) => ({ ...current, name: event.target.value }));
                  setCategoryError("");
                }}
                autoFocus
              />
              <label className="categories-field-label">
                Description <span>Optional</span>
              </label>
              <textarea
                className="categories-input categories-textarea"
                placeholder="Briefly describe this category"
                value={categoryForm.description}
                onChange={(event) =>
                  setCategoryForm((current) => ({ ...current, description: event.target.value }))
                }
                rows={2}
              />
              {categoryError && <p className="categories-form-error">{categoryError}</p>}
              <div className="categories-modal-actions">
                <button type="button" className="categories-modal-cancel" onClick={closeCategoryModal} disabled={categorySaving}>
                  Cancel
                </button>
                <button type="submit" className="categories-modal-primary" disabled={categorySaving}>
                  {categorySaving ? "Saving..." : categoryModal === "add" ? "Add Category" : "Save Changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {foodModal && (
        <div className="categories-modal-overlay" onClick={closeFoodModal}>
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
                  <FoodThumbnail image={selectedFood.image} className="categories-recipe-thumbnail" />
                  <div>
                    <h3>{selectedFood.name}</h3>
                    <span>{getCategoryName(selectedFood.categoryId)}</span>
                  </div>
                  <strong>₱{Number(selectedFood.price).toFixed(2)}</strong>
                </div>

                <div className="categories-recipe-heading">
                  <div>
                    <h3>Required Ingredients</h3>
                    <p>Quantities needed for one serving</p>
                  </div>
                  <span>{selectedFood.recipe.length} items</span>
                </div>

                <div className="categories-recipe-list">
                  {selectedFood.recipe.length > 0 ? (
                    selectedFood.recipe.map((line, index) => (
                      <div className="categories-recipe-line" key={`${line.inventoryItemId}-${index}`}>
                        <div className="categories-recipe-line-icon"><Package size={15} /></div>
                        <span>
                          {line.ingredientName || getIngredient(line.inventoryItemId)?.name || "Unknown ingredient"}
                        </span>
                        <strong>{line.quantity} {line.unit}</strong>
                      </div>
                    ))
                  ) : (
                    <div className="categories-empty">
                      <div><Package size={23} /></div>
                      <strong>No recipe ingredients yet</strong>
                      <span>Edit this food item after adding ingredients in Stocks.</span>
                    </div>
                  )}
                </div>

                <div className="categories-recipe-note">
                  <Check size={15} />
                  <p>
                    Ingredient quantities are stored per serving. The POS can use this recipe for stock deduction when an order is completed.
                  </p>
                </div>

                <button type="button" className="categories-modal-primary categories-recipe-done" onClick={closeFoodModal}>
                  Done
                </button>
              </div>
            )}

            {(foodModal === "add" || foodModal === "edit") && (
              <form className="categories-form" onSubmit={handleSaveFood}>
                <div className="categories-form-row">
                  <div>
                    <label className="categories-field-label">Food Name</label>
                    <input
                      className="categories-input"
                      type="text"
                      placeholder="e.g. Sisig Rice Meal"
                      value={foodForm.name}
                      onChange={(event) => handleFoodFormChange("name", event.target.value)}
                      maxLength={150}
                      required
                    />
                  </div>
                  <div>
                    <label className="categories-field-label">Category</label>
                    <div className="categories-input-select">
                      <select
                        className="categories-input"
                        value={foodForm.categoryId}
                        onChange={(event) => handleFoodFormChange("categoryId", event.target.value)}
                        required
                      >
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>{category.name}</option>
                        ))}
                      </select>
                      <ChevronDown size={15} />
                    </div>
                  </div>
                </div>

                <label className="categories-field-label">Description</label>
                <textarea
                  className="categories-input categories-textarea"
                  placeholder="Short description of the food item"
                  value={foodForm.description}
                  onChange={(event) => handleFoodFormChange("description", event.target.value)}
                  rows={2}
                />

                <div className="categories-upload-section">
                  <div className="categories-upload-heading">
                    <label className="categories-field-label">Food Image</label>
                    <span>Optional</span>
                  </div>
                  <div className="categories-upload-box">
                    <FoodThumbnail image={activeFoodImage} className="categories-upload-preview" />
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
                      <label htmlFor="categories-food-image" className="categories-upload-button">
                        <ImagePlus size={14} /> Choose Image
                      </label>
                      {activeFoodImage && (
                        <button type="button" className="categories-remove-image" onClick={handleRemoveFoodImage}>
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
                  <span className="categories-upload-hint">JPG, PNG, or WebP · Maximum 5 MB</span>
                </div>

                <div className="categories-form-row categories-price-availability">
                  <div>
                    <label className="categories-field-label">Selling Price</label>
                    <div className="categories-price-input">
                      <span>₱</span>
                      <input
                        type="number"
                        min="0"
                        max="99999999.99"
                        step="0.01"
                        placeholder="0.00"
                        value={foodForm.price}
                        onChange={(event) => handleFoodFormChange("price", event.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="categories-availability-field">
                    <label className="categories-field-label">Availability</label>
                    <button
                      type="button"
                      className={`categories-availability-control ${foodForm.available ? "active" : ""}`}
                      onClick={() => handleFoodFormChange("available", !foodForm.available)}
                      role="switch"
                      aria-checked={foodForm.available}
                    >
                      <span /> {foodForm.available ? "Available" : "Unavailable"}
                    </button>
                  </div>
                </div>

                <div className="categories-form-divider" />

                <div className="categories-ingredients-heading">
                  <div>
                    <h3>Required Ingredients</h3>
                    <p>Set the quantity used for one serving.</p>
                  </div>
                  <span>{foodForm.recipe.length} ingredients</span>
                </div>

                {inventoryItems.length === 0 && (
                  <div className="categories-notice">
                    <span>
                      No inventory ingredients are registered yet. Add ingredients in Stocks before assigning a recipe. You can still save this food item without a recipe.
                    </span>
                  </div>
                )}

                <div className="categories-ingredient-list">
                  {foodForm.recipe.map((line, index) => {
                    const ingredient = getIngredient(line.inventoryItemId);
                    return (
                      <div className="categories-ingredient-row" key={index}>
                        <div className="categories-ingredient-select">
                          <select
                            value={line.inventoryItemId}
                            onChange={(event) => handleRecipeChange(index, "inventoryItemId", event.target.value)}
                            aria-label="Select ingredient"
                          >
                            <option value="">Select ingredient</option>
                            {inventoryItems.map((option) => (
                              <option key={option.id} value={option.id}>{option.name} ({option.unit})</option>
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
                            onChange={(event) => handleRecipeChange(index, "quantity", event.target.value)}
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

                <button type="button" className="categories-add-ingredient" onClick={addRecipeLine} disabled={inventoryItems.length === 0}>
                  <Plus size={15} /> Add Ingredient
                </button>

                <div className="categories-recipe-note">
                  <Check size={15} />
                  <p>
                    Ingredient quantities are stored per serving. The POS checks and deducts these ingredients when an order is submitted.
                  </p>
                </div>

                <div className="categories-form-divider" />

                <section className="categories-extras-manager">
                  <div className="categories-extras-heading">
                    <div>
                      <h3>Menu Item Extras</h3>
                      <p>Optional add-ons available when this food is ordered.</p>
                    </div>
                    {foodModal === "edit" && (
                      <span className="categories-extras-count">{activeExtrasCount} active</span>
                    )}
                  </div>

                  {foodModal === "add" ? (
                    <div className="categories-extras-save-first">
                      <Tag size={18} />
                      <div>
                        <strong>Save this food item first</strong>
                        <p>After creating the menu item, open Edit or Extras to assign its add-ons and prices.</p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {extrasLoading ? (
                        <div className="categories-extras-loading">Loading assigned extras...</div>
                      ) : foodExtras.length > 0 ? (
                        <div className="categories-extras-list">
                          {foodExtras.map((extra) => (
                            <div className={`categories-extra-card ${extra.isActive ? "" : "inactive"}`} key={extra.id}>
                              {editingExtraId === extra.id ? (
                                <div className="categories-extra-edit-form">
                                  <div className="categories-extra-edit-fields">
                                    <div>
                                      <label>Name</label>
                                      <input
                                        type="text"
                                        value={editingExtraForm.name}
                                        onChange={(event) => handleEditingExtraChange("name", event.target.value)}
                                        maxLength={100}
                                      />
                                    </div>
                                    <div>
                                      <label>Price (₱)</label>
                                      <input
                                        type="number"
                                        min="0"
                                        max="99999999.99"
                                        step="0.01"
                                        value={editingExtraForm.price}
                                        onChange={(event) => handleEditingExtraChange("price", event.target.value)}
                                      />
                                    </div>
                                    <div>
                                      <label>Display Order</label>
                                      <input
                                        type="number"
                                        min="0"
                                        max="65535"
                                        step="1"
                                        value={editingExtraForm.sortOrder}
                                        onChange={(event) => handleEditingExtraChange("sortOrder", event.target.value)}
                                      />
                                    </div>
                                  </div>
                                  <div className="categories-extra-edit-actions">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingExtraId(null);
                                        setEditingExtraForm(emptyExtraForm);
                                        setExtraFormError("");
                                      }}
                                      disabled={extraSaving}
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateExtra(extra.id)}
                                      disabled={extraSaving}
                                    >
                                      {extraSaving ? "Saving..." : "Save"}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <div className="categories-extra-info">
                                    <div className="categories-extra-name-row">
                                      <strong>{extra.name}</strong>
                                      <span className={`categories-extra-status ${extra.isActive ? "active" : "inactive"}`}>
                                        {extra.isActive ? "Active" : "Inactive"}
                                      </span>
                                    </div>
                                    <span className="categories-extra-price">₱{extra.price.toFixed(2)}</span>
                                  </div>
                                  <div className="categories-extra-actions">
                                    <button type="button" onClick={() => openEditExtra(extra)} disabled={extraSaving} title="Edit extra">
                                      <Pencil size={14} /> Edit
                                    </button>
                                    {extra.isActive ? (
                                      <button
                                        type="button"
                                        className="categories-extra-remove"
                                        onClick={() => handleRemoveExtra(extra)}
                                        disabled={extraSaving}
                                        title="Remove this extra"
                                      >
                                        <Trash2 size={14} /> Remove
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="categories-extra-restore"
                                        onClick={() => handleReactivateExtra(extra)}
                                        disabled={extraSaving}
                                        title="Reactivate this extra"
                                      >
                                        <RotateCcw size={14} /> Restore
                                      </button>
                                    )}
                                  </div>
                                </>
                              )}

                              <div className="categories-extra-recipe-summary">
                                <span>
                                  {extra.ingredients.length > 0
                                    ? `${extra.ingredients.length} ingredient${extra.ingredients.length === 1 ? "" : "s"} configured`
                                    : "No ingredient recipe · No stock deduction"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleExtraRecipeEditor(extra)}
                                  disabled={extraSaving || !extra.isActive}
                                >
                                  {editingExtraRecipeId === extra.id ? "Close Recipe" : extra.ingredients.length > 0 ? "Edit Ingredients" : "Set Ingredients"}
                                </button>
                              </div>

                              {editingExtraRecipeId === extra.id && (
                                <div className="categories-extra-recipe-editor">
                                  <div className="categories-extra-recipe-heading">
                                    <div>
                                      <strong>Ingredient Recipe</strong>
                                      <p>Quantities are required for each time this extra is selected.</p>
                                    </div>
                                    <span>PER EXTRA</span>
                                  </div>

                                  {editingExtraRecipe.length > 0 ? (
                                    <div className="categories-extra-recipe-lines">
                                      {editingExtraRecipe.map((line, index) => (
                                        <div className="categories-extra-recipe-line" key={`${extra.id}-${index}`}>
                                          <select
                                            value={line.inventoryItemId}
                                            onChange={(event) => handleExtraRecipeChange(index, "inventoryItemId", event.target.value)}
                                          >
                                            <option value="">Select ingredient</option>
                                            {inventoryItems.map((ingredient) => (
                                              <option key={ingredient.id} value={ingredient.id}>
                                                {ingredient.name} ({ingredient.unit})
                                              </option>
                                            ))}
                                          </select>
                                          <input
                                            type="number"
                                            min="0.001"
                                            max="999999999.999"
                                            step="0.001"
                                            placeholder="Quantity"
                                            value={line.quantity}
                                            onChange={(event) => handleExtraRecipeChange(index, "quantity", event.target.value)}
                                          />
                                          <button
                                            type="button"
                                            onClick={() => removeExtraRecipeLine(index)}
                                            aria-label="Remove ingredient from extra recipe"
                                            disabled={extraSaving}
                                          >
                                            <X size={15} />
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="categories-extra-recipe-empty">
                                      No ingredients configured. This extra will not deduct stock until you add a recipe.
                                    </p>
                                  )}

                                  <div className="categories-extra-recipe-actions">
                                    <button
                                      type="button"
                                      onClick={addExtraRecipeLine}
                                      disabled={extraSaving || inventoryItems.length === 0}
                                    >
                                      <Plus size={14} /> Add Ingredient
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveExtraRecipe(extra.id)}
                                      disabled={extraSaving}
                                    >
                                      {extraSaving ? "Saving..." : "Save Recipe"}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="categories-extras-empty">
                          <Tag size={20} />
                          <strong>No extras assigned</strong>
                          <span>This item will not show an extras section in the POS.</span>
                        </div>
                      )}

                      <div className="categories-extra-create-form">
                        <div className="categories-extra-create-heading">
                          <div>
                            <h4>Add an Extra</h4>
                            <p>Assign an optional add-on to this food item.</p>
                          </div>
                        </div>

                        <div className="categories-extra-create-fields">
                          <div>
                            <label htmlFor="categories-extra-name">Extra Name</label>
                            <input
                              id="categories-extra-name"
                              type="text"
                              placeholder="e.g. Extra Rice"
                              value={extraForm.name}
                              onChange={(event) => handleExtraFormChange("name", event.target.value)}
                              maxLength={100}
                            />
                          </div>
                          <div>
                            <label htmlFor="categories-extra-price">Price (₱)</label>
                            <input
                              id="categories-extra-price"
                              type="number"
                              min="0"
                              max="99999999.99"
                              step="0.01"
                              placeholder="0.00"
                              value={extraForm.price}
                              onChange={(event) => handleExtraFormChange("price", event.target.value)}
                            />
                          </div>
                          <div>
                            <label htmlFor="categories-extra-order">Display Order</label>
                            <input
                              id="categories-extra-order"
                              type="number"
                              min="0"
                              max="65535"
                              step="1"
                              value={extraForm.sortOrder}
                              onChange={(event) => handleExtraFormChange("sortOrder", event.target.value)}
                            />
                          </div>
                        </div>

                        <label className="categories-extra-bulk-toggle">
                          <input
                            type="checkbox"
                            checked={assignExtraToOtherItems}
                            onChange={(event) => {
                              setAssignExtraToOtherItems(event.target.checked);
                              setSelectedExtraTargetIds([]);
                            }}
                          />
                          <span><CopyPlus size={15} /> Also assign this extra to other menu items</span>
                        </label>

                        {assignExtraToOtherItems && (
                          <div className="categories-extra-targets">
                            <div className="categories-extra-targets-heading">
                              <strong>Select other menu items</strong>
                              <span>{selectedExtraTargetIds.length} selected</span>
                            </div>
                            {otherMenuItems.length > 0 ? (
                              <div className="categories-extra-target-list">
                                {otherMenuItems.map((item) => {
                                  const checked = selectedExtraTargetIds.includes(item.id);
                                  return (
                                    <label className="categories-extra-target" key={item.id}>
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(event) => {
                                          setSelectedExtraTargetIds((current) =>
                                            event.target.checked
                                              ? [...current, item.id]
                                              : current.filter((id) => id !== item.id)
                                          );
                                        }}
                                      />
                                      <span>
                                        <strong>{item.name}</strong>
                                        <small>{getCategoryName(item.categoryId)}</small>
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="categories-extra-no-targets">No other menu items are available.</p>
                            )}
                            <p className="categories-extra-bulk-hint">
                              The same initial price will be used for all selected items. You can edit each item's price separately afterward.
                            </p>
                          </div>
                        )}

                        {extraFormError && (
                          <p className="categories-form-error" role="status">{extraFormError}</p>
                        )}

                        <button
                          type="button"
                          className="categories-extra-add-button"
                          onClick={handleAddMenuItemExtra}
                          disabled={extraSaving || extrasLoading}
                        >
                          <Plus size={15} />
                          {extraSaving
                            ? "Saving..."
                            : assignExtraToOtherItems && selectedExtraTargetIds.length > 0
                            ? `Assign to ${selectedExtraTargetIds.length + 1} Items`
                            : "Add Extra"}
                        </button>
                      </div>
                    </>
                  )}
                </section>

                {foodError && <p className="categories-form-error" role="alert">{foodError}</p>}

                <div className="categories-modal-actions">
                  <button type="button" className="categories-modal-cancel" onClick={closeFoodModal} disabled={foodSaving}>
                    Cancel
                  </button>
                  <button type="submit" className="categories-modal-primary" disabled={foodSaving}>
                    {foodSaving ? "Saving..." : foodModal === "add" ? "Add Food" : "Save Changes"}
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
