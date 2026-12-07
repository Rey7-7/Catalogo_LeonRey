import "../App.css";
import ProductCard from "../components/ProductCard";
import { useEffect, useState, useCallback } from "react";
import { getProducts } from "../services/productService";
import { Link } from "react-router";
import SearchBar from "../components/SearchBar";
import CategoryFilter from "../components/CategoryFilter";
import facebookIcon from "../assets/facebook.png";
import whatsappIcon from "../assets/whatsapp.png";
import CatalogPwaBar from "../components/CatalogPwaBar";
import { ChevronLeft } from 'lucide-react';
import { get, set } from "idb-keyval";
import heroLogo from "../assets/logo-tochomorocho.png";

const CATALOG_CACHE_KEY = "detochomorocho_catalog_cache";

function CatalogPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const isAdmin = Boolean(localStorage.getItem("leonrey_admin_token"));

  const filteredProducts = products.filter((product) => {
    const nombre = product.name.toLowerCase();
    const busqueda = searchTerm.toLowerCase();

    const matchesCategory =
      selectedCategory === "all" || selectedCategory === product.category;
    const matchesSearch = nombre.includes(busqueda);

    return matchesCategory && matchesSearch;
  });

  // Función reutilizable para cargar productos usando tu servicio público
  const loadProducts = useCallback(async () => {
  try {
    const data = await getProducts();
    setProducts(data);
    setError(null);
    // Guarda una copia fresca en IndexedDB cada vez que hay internet
    await set(CATALOG_CACHE_KEY, data);
  } catch (err) {
    console.error(err);
    // Si no hay conexión, intenta recuperar la última copia guardada en el teléfono
    const cachedProducts = await get(CATALOG_CACHE_KEY);
    if (cachedProducts && cachedProducts.length > 0) {
      setProducts(cachedProducts);
      setError(null);
    } else {
      setError("No fue posible cargar los productos.");
    }
  } finally {
    setLoading(false);
  }
}, []);

  // Carga inicial
  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Refresco silencioso cuando el usuario regresa a la pestaña/app
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadProducts();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [loadProducts]);

  return (
    <div className="app">
      {isAdmin && (
        <Link to="/admin" className="catalog-admin-link">
          <ChevronLeft size={16} aria-hidden="true" />
          Volver a Gestión
        </Link>
      )}

      <header className="header">
        <div className="header-container">
          <p className="header-eyebrow">Directo hasta tu puerta</p>

          <h1 className="header-title">
            <span className="header-title-top">Novedades y regalos</span>
            <span className="header-title-brand">DeTochoMorocho</span>
          </h1>

          <div className="header-logo-wrap">
            <img
              src={heroLogo}
              alt="DeTochoMorocho App de productos variados"
              className="header-logo"
            />
          </div>

          <div className="header-details">
            <p className="header-description">
              Encuentra artículos para el hogar, electrónica, accesorios, herramientas y más.
            </p>
            <p className="header-delivery">
              Servicio a domicilio en Altotonga y sus alrededores.
            </p>

            <CatalogPwaBar />
          </div>
        </div>
      </header>

      <main className="catalog" id="catalog">
        <h2>Explorar productos</h2>

        <div className="catalog-filters">
          <SearchBar value={searchTerm} onSearchChange={setSearchTerm} />

          <CategoryFilter
            value={selectedCategory}
            onCategoryChange={setSelectedCategory}
          />
        </div>

        {loading ? (
          <p>Cargando productos...</p>
        ) : error ? (
          <p>{error}</p>
        ) : products.length === 0 ? (
          <p>No hay productos disponibles por el momento.</p>
        ) : filteredProducts.length === 0 ? (
          <p>No encontramos productos que coincidan con “{searchTerm}”.</p>
        ) : (
          <div className="product-list">
            {filteredProducts.map((product) => {
              return (
                <ProductCard
                  key={product.id}
                  name={product.name}
                  description={product.description}
                  price={product.price}
                  inStock={product.inStock}
                  featured={product.featured}
                  image={product.image}
                  slug={product.slug}
                />
              );
            })}
          </div>
        )}
      </main>

      <footer className="footer">
        <p>Puedes contactarnos mediante nuestras redes sociales:</p>
        <nav className="footer-social-links" aria-label="Redes sociales">
          <a
            href="https://www.facebook.com/share/1Dyniz75Pn/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Visítanos en Facebook"
          >
            <img src={facebookIcon} alt="" />
          </a>
          <a
            href="https://wa.me/522261009312"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Contáctanos por WhatsApp"
          >
            <img src={whatsappIcon} alt="" />
          </a>
        </nav>
        <p>
          Recuerda que solo realizamos envíos en Altotonga y sus alrededores.
        </p>
      </footer>
    </div>
  );
}

export default CatalogPage;
