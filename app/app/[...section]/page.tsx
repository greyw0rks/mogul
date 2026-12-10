import { Launcher } from "../../../components/Launcher";
export function generateStaticParams() {
  return ["play","lobby","match","empire","empire/deals","community","competitive","tournaments","economy","protection","auctions","bank","profile","settings","privacy","guide"].map(section => ({ section: section.split("/") }));
}
export default async function Section({params}: {params: Promise<{section: string[]}>}) {
  return <Launcher section={(await params).section.join("/")}/>;
}
