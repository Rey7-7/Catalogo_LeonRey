import { createClient } from '@sanity/client';
import jwt from 'jsonwebtoken';

const sanityClient = createClient({
  projectId: process.env.VITE_SANITY_PROJECT_ID,
  dataset: process.env.VITE_SANITY_DATASET || 'production',
  apiVersion: '2024-01-01',
  token: process.env.SANITY_WRITE_TOKEN,
  useCdn: false,
});

// Genera un slug limpio a partir del nombre del producto
function generarSlug(texto) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '') + '-' + Date.now().toString().slice(-4);
}

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Método no permitido' }) };
  }

  try {
    const body = JSON.parse(event.body);

    // 1. LOGIN CON PIN (en netlify/functions/admin-products.js)
    if (body.action === 'login') {
      if (body.pin && body.pin === process.env.ADMIN_PIN) {
        const token = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '60d' });
        return { statusCode: 200, body: JSON.stringify({ token }) };
      }
      // Pausa de 1.5s para frenar intentos automatizados
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return { statusCode: 401, body: JSON.stringify({ error: 'PIN incorrecto' }) };
    }

    // 2. VERIFICAR TOKEN JWT EN TODAS LAS DEMÁS ACCIONES
    const authHeader = event.headers.authorization || '';
    const token = authHeader.replace('Bearer ', '');
    try {
      jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return { statusCode: 401, body: JSON.stringify({ error: 'Sesión inválida o expirada' }) };
    }

    // 3. LISTAR PRODUCTOS PARA EL PANEL ADMIN (reemplaza el bloque 'list' actual)
    if (body.action === 'list') {
      const products = await sanityClient.fetch(
        `*[_type == "product"] | order(_createdAt desc) {
          _id,
          name,
          description,
          price,
          inStock,
          featured,
          category,
          "imageUrl": images[0].asset->url,
          "images": images[]{
            _key,
            alt,
            "assetId": asset._ref,
            "url": asset->url
          }
        }`
      );
      return { statusCode: 200, body: JSON.stringify({ products }) };
    }

    // 4. CREAR PRODUCTO (soporta de 1 a 6 imágenes en Base64)
    if (body.action === 'create') {
      const { name, description, price, inStock, featured, category, imagesBase64 } = body.data;

      if (!imagesBase64 || imagesBase64.length === 0) {
        return { statusCode: 400, body: JSON.stringify({ error: 'Se requiere al menos 1 fotografía' }) };
      }

      const uploadedImages = [];
      for (let i = 0; i < imagesBase64.length; i++) {
        const base64Data = imagesBase64[i].split(',')[1];
        const buffer = Buffer.from(base64Data, 'base64');
        const asset = await sanityClient.assets.upload('image', buffer, {
          filename: `${generarSlug(name)}-${i + 1}.jpg`,
        });

        uploadedImages.push({
          _key: `${Date.now()}-${i}`,
          _type: 'image',
          alt: `${name} - imagen ${i + 1}`, // Cumple validación obligatoria de tu esquema
          asset: {
            _type: 'reference',
            _ref: asset._id,
          },
        });
      }

      const newProduct = await sanityClient.create({
        _type: 'product',
        name: name.trim(),
        description: description.trim(),
        price: Number(price),
        inStock: Boolean(inStock),
        featured: Boolean(featured),
        category,
        slug: {
          _type: 'slug',
          current: generarSlug(name),
        },
        images: uploadedImages,
      });

      return { statusCode: 200, body: JSON.stringify({ product: newProduct }) };
    }

    // 5. ACTUALIZAR PRODUCTO (edición rápida o formulario completo con imágenes)
    if (body.action === 'update') {
      const { id, fields, imagesList } = body.data;
      const patchData = { ...fields };

      if (typeof patchData.price !== 'undefined') {
        patchData.price = Number(patchData.price);
      }

      // Si viene un arreglo de imágenes editado (mezcla de existentes y nuevas en Base64)
      if (Array.isArray(imagesList) && imagesList.length > 0) {
        const finalImages = [];
        const productName = patchData.name || 'Producto';

        for (let i = 0; i < imagesList.length; i++) {
          const imgItem = imagesList[i];

          if (imgItem.isNew) {
            const base64Data = imgItem.src.split(',')[1];
            const buffer = Buffer.from(base64Data, 'base64');
            const asset = await sanityClient.assets.upload('image', buffer, {
              filename: `${generarSlug(productName)}-${i + 1}.jpg`,
            });

            finalImages.push({
              _key: `${Date.now()}-${i}`,
              _type: 'image',
              alt: `${productName} - imagen ${i + 1}`,
              asset: { _type: 'reference', _ref: asset._id },
            });
          } else {
            finalImages.push({
              _key: imgItem._key || `${Date.now()}-${i}`,
              _type: 'image',
              alt: `${productName} - imagen ${i + 1}`,
              asset: { _type: 'reference', _ref: imgItem.assetId },
            });
          }
        }

        patchData.images = finalImages;
      }

      const updated = await sanityClient.patch(id).set(patchData).commit();
      return { statusCode: 200, body: JSON.stringify({ product: updated }) };
    }

    // 6. ELIMINAR PRODUCTO
    if (body.action === 'delete') {
      await sanityClient.delete(body.id);
      return { statusCode: 200, body: JSON.stringify({ deleted: true }) };
    }

    return { statusCode: 400, body: JSON.stringify({ error: 'Acción no reconocida' }) };
  } catch (error) {
    return { statusCode: 500, body: JSON.stringify({ error: error.message }) };
  }
};