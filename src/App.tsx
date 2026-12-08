import { useTranslation } from "react-i18next";
import { Route, Routes } from "react-router";
import { Header } from "./components/Header";
import { AboutPage } from "./pages/AboutPage";
import { ConnectPage } from "./pages/ConnectPage";
import { ReferralsPage } from "./pages/ReferralsPage";
import { ViewerPage } from "./pages/ViewerPage";

export function App() {
  const { t } = useTranslation();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-surface focus:p-2">{t("nav.skip")}</a>
      <Header />
      <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <Routes>
          <Route path="/" element={<ViewerPage />} />
          <Route path="/referrals" element={<ReferralsPage />} />
          <Route path="/connect" element={<ConnectPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<ViewerPage />} />
        </Routes>
      </main>
      <footer className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted sm:px-6">{t("footer.disclaimer")}</footer>
    </>
  );
}
