import Terminal from "@/components/Terminal";

export default async function TokenPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <main className="min-h-screen">
      <Terminal initialTokenId={id} />
    </main>
  );
}
