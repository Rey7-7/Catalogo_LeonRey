import { Link } from "react-router"

function ProductCard({name, description, price, inStock, featured, image, slug}){

const phoneNumber = '522261009312'
const message = `Hola, me interesa el producto ${name} con precio de $${price}.`
const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`
const isFeatured = featured && inStock

    return (
        <article className={isFeatured ? 'product-card product-card--featured' : 'product-card'}>
            {isFeatured && (<span className="featured-badge">Destacado</span>)}
            <img 
            className="product-image"
            src={image}
            alt={name}
            />
            <h3>
                <Link
                className="product-card-link"
                to={`/productos/${slug}`}
                >
                {name}
                </Link>
            </h3>
            <p className="product-card-description">{description}</p>
            <p className="product-price">Precio: ${price}</p>
            {inStock ? (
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
        </article>
    )
}

export default ProductCard