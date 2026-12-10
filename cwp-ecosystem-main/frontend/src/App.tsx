import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import PortalPage from './pages/PortalPage';
import DashboardPage from './pages/DashboardPage';
import LandingEnd from './pages/LandingEnd';
import ReviewPage from './pages/ReviewPage';
import { DirectoryHome, BusinessDetail, BusinessEnquiries, AddBusiness } from './modules/directory/DirectoryPages';
import { NewsHome, ArticlePage, WriteArticle } from './modules/news/NewsPages';
import { EventsHome, EventDetail, AddEvent, MyPasses } from './modules/events/EventsPages';
import { ForumHome, ForumThread, AskQuestion } from './modules/forum/ForumPages';
import { PhotosHome, AlbumDetail, NewAlbum } from './modules/photo-gallery/PhotoGalleryPages';
import { ProductsHome, ProductDetail, NewProduct } from './modules/product-gallery/ProductGalleryPages';
import { TendersHome, TenderDetail, TenderWatchlist } from './modules/tenders/TendersPages';
import { ToolsHome } from './modules/tools/UnitConverter';
import { ArticlesHome, ArticleDetail, WriteArticleLongform } from './modules/articles/ArticlesPages';
import {
  UploadPage,
  ModeratePage,
  EditPage,
  AdminPage,
  ChiefPage,
} from './pages/StaffPages';

export default function App() {
  return (
    <BrowserRouter>
      <nav
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          padding: 16,
          flexWrap: 'wrap',
          gap: 8,
          borderBottom: '1px solid #EDE8E0',
          background: '#FFFEFB',
        }}
      >
        <Link to="/">
          <b>CWP</b>
        </Link>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/portal">Jobs</Link>
          <Link to="/directory">Directory</Link>
          <Link to="/news">News</Link>
          <Link to="/events">Events</Link>
          <Link to="/forum">Forum</Link>
          <Link to="/photos">Photos</Link>
          <Link to="/products">Products</Link>
          <Link to="/tenders">Tenders</Link>
          <Link to="/tools">Tools</Link>
          <Link to="/articles">Articles</Link>
          <Link to="/portal/dashboard">Dashboard</Link>
          <Link to="/login">Log in</Link>
          <Link to="/register">Sign up</Link>
        </div>
      </nav>

      <Routes>
        <Route
          path="/"
          element={
            <div style={{ textAlign: 'center', padding: 32 }}>
              <h1>India’s construction hub</h1>
              <p>
                Jobs · Directory · News · Events · Forum · Photo & Product galleries · Tenders · Unit converter.
                Cream UI · Role-based workflow · India-first.
              </p>
              <LandingEnd />
            </div>
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/portal" element={<PortalPage />} />
        <Route path="/portal/dashboard" element={<DashboardPage />} />
        <Route path="/portal/upload" element={<UploadPage />} />
        <Route path="/portal/moderate" element={<ModeratePage />} />
        <Route path="/portal/edit" element={<EditPage />} />
        <Route path="/portal/admin" element={<AdminPage />} />
        <Route path="/portal/chief" element={<ChiefPage />} />
        <Route path="/portal/review" element={<ReviewPage />} />

        {/* Business Directory */}
        <Route path="/directory" element={<DirectoryHome />} />
        <Route path="/directory/add" element={<AddBusiness />} />
        <Route path="/directory/:id" element={<BusinessDetail />} />
        <Route path="/directory/:id/enquiries" element={<BusinessEnquiries />} />

        {/* Construction News / Articles */}
        <Route path="/news" element={<NewsHome />} />
        <Route path="/news/write" element={<WriteArticle />} />
        <Route path="/news/:slug" element={<ArticlePage />} />

        {/* Construction Events */}
        <Route path="/events" element={<EventsHome />} />
        <Route path="/events/add" element={<AddEvent />} />
        <Route path="/events/passes" element={<MyPasses />} />
        <Route path="/events/:slug" element={<EventDetail />} />

        {/* Discussion Forum */}
        <Route path="/forum" element={<ForumHome />} />
        <Route path="/forum/ask" element={<AskQuestion />} />
        <Route path="/forum/:id" element={<ForumThread />} />

        {/* Photo Gallery */}
        <Route path="/photos" element={<PhotosHome />} />
        <Route path="/photos/new" element={<NewAlbum />} />
        <Route path="/photos/:id" element={<AlbumDetail />} />

        {/* Product Gallery */}
        <Route path="/products" element={<ProductsHome />} />
        <Route path="/products/new" element={<NewProduct />} />
        <Route path="/products/:id" element={<ProductDetail />} />

        {/* Tenders & Projects */}
        <Route path="/tenders" element={<TendersHome />} />
        <Route path="/tenders/watchlist" element={<TenderWatchlist />} />
        <Route path="/tenders/:id" element={<TenderDetail />} />

        {/* Tools — Unit Converter */}
        <Route path="/tools" element={<ToolsHome />} />
        <Route path="/articles" element={<ArticlesHome />} />
        <Route path="/articles/write" element={<WriteArticleLongform />} />
        <Route path="/articles/:slug" element={<ArticleDetail />} />
      </Routes>

      <footer style={{ textAlign: 'center', padding: 32, color: '#666' }}>
        <Link to="/login">Log in</Link> · <Link to="/register">Sign up</Link> ·{' '}
        <Link to="/forgot-password">Forgot password?</Link>
        <br />
        Terms · Privacy · DPDP · v8.1 Ecosystem modules
      </footer>
    </BrowserRouter>
  );
}
