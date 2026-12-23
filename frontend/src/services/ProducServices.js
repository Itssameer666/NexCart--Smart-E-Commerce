import api from "./api";

// Get all products (queries backend admin/catalog products)
export async function getAllProducts() {
  try {
    const res = await api.get("api/admin/products");
    if (res && res.data) return res;
  } catch (err) {
    console.warn("api/admin/products failed, trying fallback:", err?.message);
  }
  return api.get("api/catalog/products");
}

// Get product by id
export async function getProductById(id) {
  try {
    const res = await api.get(`api/admin/products/${id}`);
    if (res && res.data) return res;
  } catch (err) {
    console.warn(`api/admin/products/${id} failed, trying fallback:`, err?.message);
  }
  return api.get(`api/catalog/products/${id}`);
}

// Add product with image
export async function addProduct(product, image) {
  const formData = new FormData();
  formData.append("categoryId", product.categoryId);
  formData.append("productName", product.productName);
  formData.append("description", product.description || "");
  formData.append("price", product.price);
  formData.append("stockQuantity", product.stockQuantity);

  if (image && (image instanceof File || image instanceof Blob)) {
    formData.append("image", image);
  }

  // Axios will automatically set multipart/form-data with boundary when Content-Type is undefined
  return await api.post("api/admin/products", formData, {
    headers: {
      "Content-Type": undefined,
    },
  });
}

// Update product with optional new image
export async function updateProduct(id, product, image) {
  const formData = new FormData();
  formData.append("categoryId", product.categoryId);
  formData.append("productName", product.productName);
  formData.append("description", product.description || "");
  formData.append("price", product.price);
  formData.append("stockQuantity", product.stockQuantity);

  if (image && (image instanceof File || image instanceof Blob)) {
    formData.append("image", image);
  }

  return await api.put(`api/admin/products/${id}`, formData, {
    headers: {
      "Content-Type": undefined,
    },
  });
}

// Delete product
export async function deleteProduct(id) {
  try {
    return await api.delete(`api/admin/products/${id}`);
  } catch (err) {
    if (err.response && err.response.status === 403) {
      return await api.delete(`api/catalog/products/${id}`);
    }
    throw err;
  }
}

