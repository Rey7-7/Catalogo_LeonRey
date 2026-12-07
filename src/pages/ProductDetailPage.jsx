import { useParams } from "react-router";
import { useEffect, useState } from "react";
import { getProductBySlug } from "../services/productService";
import { Link } from "react-router";
import { X } from 'lucide-react';
import { ChevronLeft } from 'lucide-react';
import { ChevronRight } from 'lucide-react';
import { get } from "idb-keyval";

const CATALOG_CACHE_KEY = "detochomorocho_catalog_cache";

function ProductDetailPage() {
  const { slug } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const phoneNumber = "522261009312";

  useEffect(() => {
  async function loadProductDetail() {
    try {
      setLoading(true);
      const data = await getProductBySlug(slug); // Tu función actual de productService
      if (!data) throw new Error("Producto no encontrado");
      setProduct(data);
      setError(null);
    } catch (err) {
      console.error(err);
      // Si falla por falta de internet, buscamos el producto en el caché del catálogo
      const cachedList = (await get(CATALOG_CACHE_KEY)) || [];
      const fallbackProduct = cachedList.find((item) => item.slug === slug);

     if (fallbackProduct) {
      setProduct({
        ...fallbackProduct,
        images:
          fallbackProduct.images?.length > 0
            ? fallbackProduct.images
            : fallbackProduct.image
              ? [
                  {
                    _key: "offline-cover",
                    alt: fallbackProduct.imageAlt || fallbackProduct.name,
                    url: fallbackProduct.image,
                  },
                ]
              : [],
      });
      setError(null);
    } else {
      setError("No fue posible cargar el producto.");
    }
    } finally {
      setLoading(false);
    }
  }

  loadProductDetail();
}, [slug]);

  const images = product?.images ?? [];
  const currentImage = images[currentImageIndex];

  function changeImage(direction) {
    if (images.length < 2) return;

    setCurrentImageIndex(
      (index) => (index + direction + images.length) % images.length,
    );
  }

  useEffect(() => {
    if (!isImageModalOpen) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsImageModalOpen(false);
      } else if (event.key === "ArrowLeft" && images.length > 1) {
        event.preventDefault();
        setCurrentImageIndex(
          (index) => (index - 1 + images.length) % images.length,
        );
      } else if (event.key === "ArrowRight" && images.length > 1) {
        event.preventDefault();
        setCurrentImageIndex((index) => (index + 1) % images.length);
      }
    }

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isImageModalOpen, images.length]);

  const whatsappUrl = product
    ? `https://wa.me/${phoneNumber}?text=${encodeURIComponent(
        `Hola, me interesa el siguiente producto: ${product.name} con precio de $${product.price}.`,
      )}`
    : "#";

  return (
    <main className="product-detail-page">
      {loading ? (
        <section className="product-detail-state">
          <p>Cargando producto...</p>
        </section>
      ) : error ? (
        <section className="product-detail-state product-detail-state--error">
          <p>{error}</p>
        </section>
      ) : product === null ? (
        <section className="product-detail-state product-detail-state--empty">
          <h1>No se encontró el producto.</h1>
          <Link className="product-detail-back" to="/">
            ← Volver al catálogo
          </Link>
        </section>
      ) : (
        <article className="product-detail">
          <Link className="product-detail-back" to="/">
            ← Volver al catálogo
          </Link>

          {currentImage ? (
            <div className="product-detail-gallery">
              <img
                className="product-detail-image"
                src={currentImage.url}
                alt={currentImage.alt || `${product.name}, imagen ${currentImageIndex + 1}`}
                loading={currentImageIndex === 0 ? "eager" : "lazy"}
                role="button"
                tabIndex={0}
                onClick={() => setIsImageModalOpen(true)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setIsImageModalOpen(true);
                  }
                }}
              />
              {images.length > 1 && (
                <div className="image-carousel-controls">
                  <button
                    type="button"
                    className="image-carousel-button"
                    onClick={() => changeImage(-1)}
                    aria-label="Imagen anterior"
                  >
                    <ChevronLeft/>
                  </button>
                  <button
                    type="button"
                    className="image-carousel-button"
                    onClick={() => changeImage(1)}
                    aria-label="Imagen siguiente"
                  >
                    <ChevronRight/>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="product-detail-no-image">
              Este producto no tiene imágenes.
            </div>
          )}

          <div className="product-detail-content">
            <h1>{product.name}</h1>

            <p className="product-detail-description">{product.description}</p>

            <p className="product-detail-price">Precio: ${product.price}</p>

            <p
              className={
                product.inStock
                  ? "product-detail-stock product-detail-stock--available"
                  : "product-detail-stock product-detail-stock--unavailable"
              }
            >
              {product.inStock ? "Disponible" : "Agotado"}
            </p>

            <div className="product-detail-actions">
              {product.inStock ? (
                <a
                  className="product-link"
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Consultar por WhatsApp
                </a>
              ) : (
                <span className="product-link product-link--disabled">
                  Producto agotado
                </span>
              )}
            </div>
          </div>
        </article>
      )}

      {isImageModalOpen && currentImage && (
        <div
          className="image-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Vista ampliada del producto"
          onClick={() => setIsImageModalOpen(false)}
        >
          <button
            type="button"
            className="image-modal-close"
            onClick={() => setIsImageModalOpen(false)}
            aria-label="Cerrar imagen"
          >
            <X size={24} strokeWidth={2.5} aria-hidden="true" />
          </button>

          <div className="image-modal-content">
            <img
              className="image-modal-image"
              src={currentImage.url}
              alt={currentImage.alt || product?.name}
              onClick={(event) => event.stopPropagation()}
            />
            {images.length > 1 && (
              <div className="image-carousel-controls">
                <button
                  type="button"
                  className="image-carousel-button"
                  onClick={(event) => {
                    event.stopPropagation();
                    changeImage(-1);
                  }}
                  aria-label="Imagen anterior"
                >
                  <ChevronLeft />
                </button>
                <button
                  type="button"
                  className="image-carousel-button"
                  onClick={(event) => {
                    event.stopPropagation();
                    changeImage(1);
                  }}
                  aria-label="Imagen siguiente"
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export default ProductDetailPage;
