import Link from "next/link";
import Catalog from "./Catalog";

export const metadata = { title: "Character creation · Echoes of Aether" };

export default function Create() {
  return <main className="sanctuary grid place-items-center p-6">
    <section className="panel text-center">
      <h1>Character creation</h1>
      <p>The character creator is in development for F04. The arena gates are still closed.</p>
      <Catalog />
      <Link className="small-button" href="/">Return to menu</Link>
    </section>
  </main>;
}
