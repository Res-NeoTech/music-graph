import { Metadata } from "next";
import { redirect } from "next/navigation";

type Props = {
  searchParams: { [key: string]: string | string[] | undefined } | Promise<{ [key: string]: string | string[] | undefined }>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await Promise.resolve(searchParams);

  const query = Array.isArray(q) ? q[0] : q;

  return {
    title: `Results for ${query}`
  };
}

export default async function SearchPage({ searchParams }: Props) {
  const { q } = await Promise.resolve(searchParams);

  const query = Array.isArray(q) ? q[0] : q;

  if (!query) {
    redirect("/");
  }

  return (
    <div>
      <h1>{query}</h1>
    </div>
  );
}