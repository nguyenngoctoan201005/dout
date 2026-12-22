"use client";

import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import {
  ShoppingCart, Search, User, Menu, X, Laptop, ArrowRight,
  ChevronDown, LogOut, Package, LayoutDashboard, TrendingUp,
} from "lucide-react";
import { useCartStore, useAuthStore } from "@ecommerce/lib/store";
import { productApi } from "@ecommerce/lib/api";
import { useLogout } from "@/hooks";
import { Button } from "@ecommerce/ui";
import { cn, formatPrice, hasAdminRole } from "@ecommerce/lib/utils";
import { getAdminDashboardUrl } from "@ecommerce/lib/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { TopBar, Logo } from "./HeaderParts";
import CategoryMenu from "./CategoryMenu";

const emptySubscribe = () => () => { };

export default function Header() {
  const t = useTranslations("Header");
  const router = useRouter();
  const itemCount = useCartStore(state => state.totalItems());
  const { user, isAuthenticated, token } = useAuthStore();
  const logoutMutation = useLogout();
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const cartCount = hydrated ? itemCount : 0;
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    const timer = setTimeout(() => setDebouncedQuery(trimmed), 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: suggestions = [], isFetching: isSuggesting } = useQuery({
    queryKey: ["product-suggest", debouncedQuery],
    queryFn: () => productApi.suggest(debouncedQuery).then((res) => res.data),
    enabled: debouncedQuery.length >= 2,
    staleTime: 30_000,
  });

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", keyHandler);
    };
  }, []);

  const isAdmin = hasAdminRole(token, user);
  const search = (value: string) => {
    const query = value.trim();
    if (query) {
      setSearchOpen(false);
      router.push({ pathname: "/products", query: { search: query } });
    }
  };
  const POPULAR_SEARCHES = ["RTX 4060", "ThinkPad", "Core i5", "Ryzen 7", "Vivobook", "Legion"];
  const showQuickSearches = searchOpen && debouncedQuery.length < 2;
  const showDropdown = searchOpen && debouncedQuery.length >= 2;

  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-xs">
      <TopBar />

      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center gap-3 md:gap-4 h-16">
          <Logo />

          <CategoryMenu />

          {/* Live Autocomplete Search */}
          <div ref={searchRef} className="relative flex-1 max-w-xl hidden md:block">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchQuery.trim()) {
                  search(searchQuery);
                  setSearchQuery("");
                }
              }}
              className="flex w-full"
            >
              <div className="flex w-full bg-slate-100/90 ring-1 ring-slate-200/80 focus-within:bg-white focus-within:ring-2 focus-within:ring-primary-500/40 rounded-full overflow-hidden transition-all">
                <input
                  type="text"
                  role="combobox"
                  aria-controls="header-search-suggestions"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder={t("searchPlaceholder")}
                  aria-autocomplete="list"
                  aria-expanded={showDropdown || showQuickSearches}
                  className="flex-1 px-4 py-2 text-sm text-navy placeholder:text-slate-500 outline-none bg-transparent"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearchQuery("");
                      setDebouncedQuery("");
                    }}
                    className="px-2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label={t("searchPlaceholder")}
                  className="px-4 text-slate-500 hover:text-primary-600 transition-colors cursor-pointer"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>
            </form>

            {showQuickSearches && (
              <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xl shadow-slate-900/10 z-50">
                <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <TrendingUp className="h-3.5 w-3.5 text-primary-600" />
                  {t("popularSearches")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_SEARCHES.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => {
                        search(kw);
                        setSearchQuery("");
                      }}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 transition-colors cursor-pointer"
                    >
                      {kw}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showDropdown && (
              <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/10 z-50">
                {isSuggesting ? (
                  <div className="px-4 py-4 text-xs text-slate-500">{t("searching")}</div>
                ) : suggestions.length === 0 ? (
                  <div className="px-4 py-4 text-sm text-slate-500">{t("noSuggestions")}</div>
                ) : (
                  <ul id="header-search-suggestions" role="listbox" className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                    {suggestions.map((item) => (
                      <li key={item.productId}>
                        <Link
                          href={`/products/${item.productId}`}
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery("");
                          }}
                          className="flex items-center gap-3 px-4 py-2.5 hover:bg-primary-50/60 transition-colors"
                        >
                          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-center">
                            {item.imageUrl ? (
                              <Image
                                src={item.imageUrl}
                                alt={item.productTitle}
                                fill
                                sizes="44px"
                                className="object-contain p-1"
                              />
                            ) : (
                              <Laptop className="h-5 w-5 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-navy">{item.productTitle}</p>
                            {item.brand && (
                              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                                {item.brand}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 text-sm font-bold text-primary-600">
                            {formatPrice(item.priceUnit)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  onClick={() => {
                    search(debouncedQuery);
                    setSearchQuery("");
                  }}
                  className="flex w-full items-center justify-between border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs font-semibold text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer"
                >
                  <span>{t("searchAllResults", { query: debouncedQuery })}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <div className="hidden md:block">
              <LanguageSwitcher />
            </div>

            <Link
              href="/cart"
              className="relative flex items-center gap-2 text-slate-700 hover:text-primary-600 hover:bg-primary-50/70 transition-colors px-3 py-2 rounded-xl"
            >
              <div className="relative">
                <ShoppingCart className="h-5 w-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-gradient-to-r from-sky-500 to-blue-600 text-white text-[10px] rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center font-bold ring-2 ring-white">
                    {cartCount > 9 ? "9+" : cartCount}
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold hidden lg:block">{t("cart")}</span>
            </Link>

            {isAuthenticated ? (
              <div className="relative" ref={profileRef}>
                <button
                  onClick={() => setProfileOpen(!profileOpen)}
                  className="flex items-center gap-2 p-1.5 pr-2.5 rounded-xl bg-slate-100/80 ring-1 ring-slate-200/80 hover:bg-primary-50/70 hover:ring-primary-200 transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 bg-gradient-to-br from-sky-500 to-blue-600 rounded-lg flex items-center justify-center text-white text-sm font-bold shadow-xs">
                    {user?.fullName?.[0]?.toUpperCase() ?? "U"}
                  </div>
                  <span className="text-sm font-semibold text-navy hidden md:block max-w-[100px] truncate">
                    {user?.fullName}
                  </span>
                  <ChevronDown className={cn("h-4 w-4 text-slate-500 hidden md:block transition-transform", profileOpen && "rotate-180")} />
                </button>

                {profileOpen && (
                  <ProfileDropdown
                    user={user}
                    isAdmin={isAdmin}
                    onLogout={() => logoutMutation.mutate()}
                    onClose={() => setProfileOpen(false)}
                  />
                )}
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link href="/login" className="text-sm font-semibold text-slate-700 hover:text-primary-600 px-3.5 py-2 rounded-xl hover:bg-primary-50/70 transition-colors">{t("login")}</Link>
                <Link href="/register" className="text-sm font-semibold text-white bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-2 rounded-xl shadow-sm shadow-sky-500/25 hover:from-sky-600 hover:to-blue-700 transition-all">{t("register")}</Link>
              </div>
            )}

            <button
              type="button"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileOpen(!mobileOpen)}
              className="p-2 text-navy md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && <MobileMenu
        onSearch={(q) => { search(q); setMobileOpen(false); }}
        onClose={() => setMobileOpen(false)}
        isAuthenticated={isAuthenticated}
      />}
    </header>
  );
}

function ProfileDropdown({
  user, isAdmin, onLogout, onClose,
}: {
  user: { fullName?: string; email?: string } | null;
  isAdmin: boolean;
  onLogout: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("Header");
  const locale = useLocale();
  return (
    <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50">
      <div className="px-4 py-3 border-b border-gray-100">
        <p className="text-sm font-semibold text-gray-900">{user?.fullName}</p>
        <p className="text-xs text-muted">{user?.email}</p>
      </div>
      <Link href="/profile" onClick={onClose} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50">
        <User className="h-4 w-4" /> {t("myAccount")}
      </Link>
      <Link href="/orders" onClick={onClose} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50">
        <Package className="h-4 w-4" /> {t("myOrders")}
      </Link>
      {isAdmin && (
        <a href={getAdminDashboardUrl(locale)} onClick={onClose} className="flex items-center gap-3 px-4 py-2.5 text-sm text-primary-600 hover:bg-primary-50">
          <LayoutDashboard className="h-4 w-4" /> {t("adminPanel")}
        </a>
      )}
      <div className="border-t border-gray-100 mt-1">
        <button onClick={onLogout} className="flex items-center gap-3 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 w-full">
          <LogOut className="h-4 w-4" /> {t("logout")}
        </button>
      </div>
    </div>
  );
}

function MobileMenu({
  onSearch, onClose, isAuthenticated,
}: {
  onSearch: (q: string) => void;
  onClose: () => void;
  isAuthenticated: boolean;
}) {
  const t = useTranslations("Header");
  const [q, setQ] = useState("");

  return (
    <div className="md:hidden border-t border-gray-200 bg-white px-4 py-4 space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) onSearch(q);
        }}
        className="flex border border-gray-300 rounded-lg overflow-hidden"
      >
        <input
          type="text" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={t("searchMobile")}
          className="flex-1 px-3 py-2 text-sm outline-none"
        />
        <button type="submit" aria-label={t("searchMobile")} className="bg-primary-500 px-3 text-white"><Search className="h-4 w-4" /></button>
      </form>
      {!isAuthenticated && (
        <div className="flex gap-2">
          <Link href="/login" onClick={onClose} className="flex-1"><Button variant="outline" className="w-full" size="sm">{t("login")}</Button></Link>
          <Link href="/register" onClick={onClose} className="flex-1"><Button className="w-full" size="sm">{t("register")}</Button></Link>
        </div>
      )}
      <nav className="space-y-1">
        {([
          ["/products", t("allProducts")],
          ["/cart", t("cart")],
          ["/orders", t("orders")],
        ] as const).map(([href, label]) => (
          <Link key={href} href={href} onClick={onClose} className="block py-2 text-sm text-gray-700 hover:text-primary-500">{label}</Link>
        ))}
      </nav>
      <div className="pt-2 border-t border-gray-100"><LanguageSwitcher /></div>
    </div>
  );
}
