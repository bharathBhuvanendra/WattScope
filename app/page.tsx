import Dashboard from "./dashboard";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ source?: string | string[] }>;
}) {
  const params = await searchParams;
  return (
    <Dashboard initialSource={params.source === "api" ? "api" : "synthetic"} />
  );
}
