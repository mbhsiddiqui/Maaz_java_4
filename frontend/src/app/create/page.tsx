import Catalog from "./Catalog";
import "./creator.css";

export const metadata = { title: "Character creation · Echoes of Aether" };

export default function Create() {
  return <main className="sanctuary creator"><Catalog /></main>;
}
