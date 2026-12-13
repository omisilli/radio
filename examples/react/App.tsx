import { createContext, useContext, useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { playRadio } from "@plusguard/radio";
import { features, find, products, stations, type Product, type Station } from "./data";
import { ConvertPage } from "./Convert";
import { loadRadioSettings, RadioInit, radioOptions } from "./Example";
import { shop } from "./radio";
import { RadioPage } from "./RadioPage";
import { SchemeSwitch } from "./Scheme";

/*
 * A plain shop that never reloads: a header, a few pages, a cart. The
 * links change the address and the page in place — as React sites do —
 * so whatever plays keeps playing while you move around.
 */

// --- A tiny router: the address is the state. ---
function usePath() {
    const [path, setPath] = useState(location.pathname);
    useEffect(() => {
        const onPop = () => setPath(location.pathname);
        addEventListener("popstate", onPop);
        addEventListener("pg-example:navigate", onPop);
        return () => {
            removeEventListener("popstate", onPop);
            removeEventListener("pg-example:navigate", onPop);
        };
    }, []);
    return path;
}

function go(to: string) {
    if (to === location.pathname) return;
    history.pushState(null, "", to);
    dispatchEvent(new Event("pg-example:navigate"));
    scrollTo(0, 0);
}

function Link({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
    const path = usePath();
    const onClick = (e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        go(to);
    };
    const current = to === "/" ? path === "/" : path.startsWith(to);
    return (
        <a href={to} onClick={onClick} className={className} aria-current={current ? "page" : undefined}>
            {children}
        </a>
    );
}

// --- The cart: kept for the visit, in memory. ---
type Cart = { items: Record<string, number>; add: (id: string) => void; remove: (id: string) => void };
const CartContext = createContext<Cart>({ items: {}, add: () => {}, remove: () => {} });
const useCart = () => useContext(CartContext);

function CartProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<Record<string, number>>({});
    const add = (id: string) => setItems((s) => ({ ...s, [id]: (s[id] || 0) + 1 }));
    const remove = (id: string) =>
        setItems((s) => {
            const next = { ...s };
            delete next[id];
            return next;
        });
    return <CartContext.Provider value={{ items, add, remove }}>{children}</CartContext.Provider>;
}

// --- Pieces. ---
function Picture({ product }: { product: Product }) {
    const c = product.color;
    const shapes = {
        tee: <path d="M30 22 L42 16 Q50 22 58 16 L70 22 L78 36 L68 40 L68 82 L32 82 L32 40 L22 36 Z" fill={c} />,
        mug: (
            <>
                <rect x="28" y="26" width="38" height="50" rx="6" fill={c} />
                <path d="M66 38 Q80 38 80 50 Q80 62 66 62" fill="none" stroke={c} strokeWidth="6" />
            </>
        ),
        cap: (
            <>
                <path d="M24 60 Q24 28 50 28 Q76 28 76 60 Z" fill={c} />
                <path d="M20 60 L84 60 Q84 68 70 68 L20 66 Z" fill={c} opacity="0.75" />
            </>
        ),
        bag: (
            <>
                <path d="M38 34 Q38 18 50 18 Q62 18 62 34" fill="none" stroke={c} strokeWidth="5" />
                <rect x="26" y="32" width="48" height="52" rx="4" fill={c} />
            </>
        ),
    };
    return (
        <div className="pg-imageGroup product-picture" style={{ background: `color-mix(in srgb, ${c} 14%, var(--surface))` }}>
            <svg viewBox="0 0 100 100" role="img" aria-label={product.name}>
                {shapes[product.shape]}
            </svg>
        </div>
    );
}

function Card({ product }: { product: Product }) {
    return (
        <Link to={`/product/${product.id}`} className="card">
            <Picture product={product} />
            <span className="card-name">{product.name}</span>
            <span className="card-price">${product.price}</span>
        </Link>
    );
}

function Header() {
    const { items } = useCart();
    const count = Object.values(items).reduce((a, b) => a + b, 0);
    return (
        <header className="site-header">
            <Link to="/" className="logo">
                Corner Shop
            </Link>
            <nav aria-label="Main">
                <Link to="/">Home</Link>
                <Link to="/shop">Shop</Link>
                <Link to="/about">About</Link>
                <Link to="/radio">Radio</Link>
                <Link to="/cart">Cart ({count})</Link>
            </nav>
        </header>
    );
}

// --- Pages. ---
function StationCard({ station }: { station: Station }) {
    return (
        <article className="station" style={{ "--station": station.color } as CSSProperties}>
            <div className="station-head">
                <div className="pg-imageGroup station-logo">
                    <img src={`/media/stations/${station.id}.svg`} alt="" width="200" height="200" />
                </div>
                <div>
                    <h3>{station.name}</h3>
                    <p className="station-genre">{station.genre}</p>
                </div>
            </div>
            <p>{station.text}</p>
            <ol className="songs">
                {station.songs.map((song) => (
                    <li key={song.src}>
                        <span>{song.title}</span>
                        <span className="artist">{song.artist}</span>
                    </li>
                ))}
            </ol>
            {/* Tunes the radio to this station and turns it on. */}
            <button type="button" className="button secondary" onClick={() => playRadio(station.id)}>
                Play {station.name}
            </button>
        </article>
    );
}

function Home() {
    return (
        <>
            <section className="hero">
                <h1>Summer drop is here</h1>
                <p>Tees, mugs, caps and totes. Turn the radio on and take your time.</p>
                <Link to="/shop" className="button">
                    Shop now
                </Link>
            </section>

            <ul className="perks">
                <li>Free shipping over $50</li>
                <li>30-day returns</li>
                <li>Printed to order</li>
            </ul>

            <h2>Popular</h2>
            <div className="grid">
                {products.slice(0, 4).map((p) => (
                    <Card key={p.id} product={p} />
                ))}
            </div>

            <section className="radio-intro">
                <h2>On the radio</h2>
                <p>
                    Thirteen stations, always on air. Press the radio in the bottom-left corner and pick one from the
                    wheel. It keeps playing while you shop.
                </p>
            </section>
            <div className="stations">
                {stations.map((s) => (
                    <StationCard key={s.id} station={s} />
                ))}
            </div>

            <h2>How the radio works</h2>
            <div className="features">
                {features.map(([title, text]) => (
                    <div key={title} className="feature">
                        <h3>{title}</h3>
                        <p>{text}</p>
                    </div>
                ))}
            </div>

            <section className="convert-cta">
                <div>
                    <h2>Adding songs to a station?</h2>
                    <p>Turn any song into the radio's format — MP3, 160 kbps, stereo — right in the browser.</p>
                </div>
                <Link to="/convert" className="button">
                    Convert songs
                </Link>
            </section>

            <h2>New arrivals</h2>
            <div className="grid">
                {products.slice(4).map((p) => (
                    <Card key={p.id} product={p} />
                ))}
            </div>

            <section className="sale">
                <div>
                    <h2>Mid-season sale</h2>
                    <p>Two totes for $35. Mix the colours, keep the music on.</p>
                </div>
                <Link to="/shop" className="button">
                    See the totes
                </Link>
            </section>

            <section className="newsletter">
                <h2>Stay in the loop</h2>
                <p>New drops and new stations, once a month.</p>
                <form onSubmit={(e) => e.preventDefault()}>
                    <label className="visually-hidden" htmlFor="email">
                        Email
                    </label>
                    <input id="email" type="email" placeholder="you@example.com" />
                    <button type="submit" className="button">
                        Sign up
                    </button>
                </form>
            </section>
        </>
    );
}

function Shop() {
    return (
        <>
            <h1>Shop</h1>
            <div className="grid">
                {products.map((p) => (
                    <Card key={p.id} product={p} />
                ))}
            </div>
        </>
    );
}

function ProductPage({ id }: { id: string }) {
    const product = find(id);
    const { add } = useCart();
    if (!product) return <NotFound />;
    return (
        <div className="product">
            <Picture product={product} />
            <div>
                <h1>{product.name}</h1>
                <p className="price">${product.price}</p>
                <p>{product.text}</p>
                <button type="button" className="button" onClick={() => add(product.id)}>
                    Add to cart
                </button>
                <p>
                    <Link to="/shop">← Back to the shop</Link>
                </p>
            </div>
        </div>
    );
}

function About() {
    return (
        <div className="prose">
            <h1>About</h1>
            <p>
                Corner Shop is a made-up store for this example. Move between the pages: the address changes, the
                page does not reload.
            </p>
        </div>
    );
}

function CartPage() {
    const { items, remove } = useCart();
    const lines = Object.entries(items).map(([id, qty]) => ({ product: find(id)!, qty }));
    const total = lines.reduce((sum, l) => sum + l.product.price * l.qty, 0);
    if (!lines.length)
        return (
            <div className="prose">
                <h1>Cart</h1>
                <p>Your cart is empty.</p>
                <Link to="/shop">Go to the shop</Link>
            </div>
        );
    return (
        <div className="prose">
            <h1>Cart</h1>
            <ul className="lines">
                {lines.map(({ product, qty }) => (
                    <li key={product.id}>
                        <span>
                            {product.name} × {qty}
                        </span>
                        <span>${product.price * qty}</span>
                        <button type="button" onClick={() => remove(product.id)}>
                            Remove
                        </button>
                    </li>
                ))}
            </ul>
            <p className="total">Total: ${total}</p>
        </div>
    );
}

function NotFound() {
    return (
        <div className="prose">
            <h1>Not found</h1>
            <Link to="/">Home</Link>
        </div>
    );
}

function Page() {
    const path = usePath();
    if (path === "/") return <Home />;
    if (path === "/shop") return <Shop />;
    if (path === "/about") return <About />;
    if (path === "/cart") return <CartPage />;
    if (path === "/convert") return <ConvertPage />;
    if (path === "/radio") return <RadioPage />;
    if (path.startsWith("/product/")) return <ProductPage id={path.slice(9)} />;
    return <NotFound />;
}

export function App() {
    return (
        <CartProvider>
            {/* Once, at the top: the radio plays on as the pages change. */}
            <RadioInit options={radioOptions(shop, loadRadioSettings(shop))} />
            <Header />
            <main>
                <SchemeSwitch />
                <Page />
            </main>
            <footer className="site-footer">
                <div className="footer-cols">
                    <div>
                        <strong>Corner Shop</strong>
                        <p>A made-up store, built to show @plusguard/radio.</p>
                    </div>
                    <nav aria-label="Shop">
                        <strong>Shop</strong>
                        <Link to="/shop">All products</Link>
                        <Link to="/product/sunset-tee">Tees</Link>
                        <Link to="/product/night-mug">Mugs</Link>
                        <Link to="/product/palm-cap">Caps</Link>
                    </nav>
                    <nav aria-label="Help">
                        <strong>Help</strong>
                        <Link to="/about">About</Link>
                        <Link to="/cart">Cart</Link>
                        <Link to="/radio">Radio settings</Link>
                        <Link to="/convert">Convert songs</Link>
                    </nav>
                    <div>
                        <strong>Radio</strong>
                        <p>{stations.map((s) => s.name).join(" · ")}</p>
                    </div>
                </div>
            </footer>
        </CartProvider>
    );
}
