import { ProductList } from "./ProductList/ProductList.tsx";
import "./App.css";

export function App() {
  return (
    <main className="app">
      <h1 className="app__title">Product Catalog</h1>
      <input placeholder="Search Bar"></input>
      <ProductList />
    </main>
  );
}
