import api from "./api";

const CATEGORY_IMG_FALLBACK_KEY = "nexcart_category_images_v1";

function readCategoryImageFallbackMap() {
  try {
    const raw = localStorage.getItem(CATEGORY_IMG_FALLBACK_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getCategoryImageFallback(id, name) {
  const map = readCategoryImageFallbackMap();
  if (id !== undefined && id !== null && map[`id_${id}`]) {
    return map[`id_${id}`];
  }
  if (name && map[`name_${String(name).trim().toLowerCase()}`]) {
    return map[`name_${String(name).trim().toLowerCase()}`];
  }
  return "";
}

function saveCategoryImageFallback(id, name, imageValue) {
  if (!imageValue) return;
  try {
    const map = readCategoryImageFallbackMap();
    if (id !== undefined && id !== null) {
      map[`id_${id}`] = imageValue;
    }
    if (name) {
      map[`name_${String(name).trim().toLowerCase()}`] = imageValue;
    }
    localStorage.setItem(CATEGORY_IMG_FALLBACK_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function clearCategoryImageFallback(id, name) {
  try {
    const map = readCategoryImageFallbackMap();
    if (id !== undefined && id !== null) {
      delete map[`id_${id}`];
    }
    if (name) {
      delete map[`name_${String(name).trim().toLowerCase()}`];
    }
    localStorage.setItem(CATEGORY_IMG_FALLBACK_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function fileToCompressedDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === "string" ? reader.result : "";
      const img = new Image();
      img.onload = () => {
        try {
          const maxSide = 360;
          const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round((img.width || 300) * scale));
          canvas.height = Math.max(1, Math.round((img.height || 300) * scale));
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

async function resolveSavedCategoryImage(resData, category, imageFile, idFallback = null) {
  if (!resData) return;
  const catId = resData.id ?? idFallback;
  const catName = resData.categoryName || category.categoryName || category.name;

  if (imageFile) {
    const dataUrl = await fileToCompressedDataUrl(imageFile);
    if (dataUrl) {
      saveCategoryImageFallback(catId, catName, dataUrl);
      resData.imagePath = dataUrl;
    }
  } else if (category.clearImage) {
    clearCategoryImageFallback(catId, catName);
    resData.imagePath = "";
  } else if (category.imagePath && !String(category.imagePath).startsWith("blob:")) {
    saveCategoryImageFallback(catId, catName, category.imagePath);
    resData.imagePath = category.imagePath;
  } else if (resData.imagePath) {
    saveCategoryImageFallback(catId, catName, resData.imagePath);
  }
}

// Get all categories
export async function getAllCategories() {
  try {
    const res = await api.get("api/auth/category/getAll");
    if (res && res.data) return res;
  } catch {
    // fallback to catalog endpoint
  }
  return api.get("api/catalog/categories");
}

// Get category by ID
export function getCategoryById(id) {
  return api.get(`api/auth/category/get/${id}`);
}

// Add category (sends Category JSON to backend + saves category image locally)
export async function addCategory(category, imageFile = null) {
  const res = await api.post("api/auth/category/add", {
    categoryName: category.categoryName || category.name,
    description: category.description || "",
  });
  await resolveSavedCategoryImage(res?.data, category, imageFile);
  return res;
}

// Update category (sends Category JSON to backend + updates category image locally)
export async function updateCategory(id, category, imageFile = null) {
  const res = await api.put(`api/auth/category/update/${id}`, {
    categoryName: category.categoryName || category.name,
    description: category.description || "",
  });
  await resolveSavedCategoryImage(res?.data, category, imageFile, id);
  return res;
}

// Delete category
export function deleteCategory(id) {
  clearCategoryImageFallback(id, null);
  return api.delete(`api/auth/category/delete/${id}`);
}
