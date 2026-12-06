import "../App.css";
import ProductCard from "../components/ProductCard";
import { useEffect, useState } from "react";
import { getProducts } from "../services/productService";
import SearchBar from "../components/SearchBar";
import CategoryFilter from "../components/CategoryFilter";
import facebookIcon from "../assets/facebook.png";
import whatsappIcon from "../assets/whatsapp.png";
import CatalogPwaBar from "../components/CatalogPwaBar";

function CatalogPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const filteredProducts = products.filter((product) => {
    const nombre = product.name.toLowerCase();
    const busqueda = searchTerm.toLowerCase();

    const matchesCategory =
      selectedCategory === "all" || selectedCategory === product.category;
    const matchesSearch = nombre.includes(busqueda);

    return matchesCategory && matchesSearch;
  });

  useEffect(() => {
    async function loadProducts() {
      try {
        const data = await getProducts();
        setProducts(data);
      } catch (error) {
        console.error(error);
        setError("No fue posible cargar los productos.");
      } finally {
        setLoading(false);
      }
    }
    loadProducts();
  }, []);

  return (
    <div className="app">
      <header className="header">
        <p className="header-eyebrow">Directo hasta tu puerta</p>

        <h1 className="header-title">Novedades y regalos DeTochoMorocho</h1>

        <p className="header-description">
          Encuentra artículos para el hogar, electrónica, accesorios,
          herramientas y más.
        </p>

        <p className="header-delivery">
          Servicio a domicilio en Altotonga y sus alrededores.
        </p>
        <CatalogPwaBar />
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
