import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section>
      <h1 className="mb-4 text-3xl font-bold">找不到這個頁面</h1>
      <p>請確認網址是否正確。</p>
      <p className="mt-6">
        <Link to="/">回到首頁</Link>
      </p>
    </section>
  );
}
