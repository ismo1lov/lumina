import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Lang = "uz" | "ru";

type Entry = { uz: string; ru: string };

/**
 * Translation keys are the English source strings. This keeps the dictionary
 * easy to extend and lets any untranslated string gracefully fall back to
 * English instead of showing a raw key.
 */
const translations: Record<string, Entry> = {
  // ── Navigation / global ────────────────────────────────────────────────
  Home: { uz: "Bosh sahifa", ru: "Главная" },
  Catalog: { uz: "Katalog", ru: "Каталог" },
  Categories: { uz: "Toifalar", ru: "Категории" },
  "About Us": { uz: "Biz haqimizda", ru: "О нас" },
  Contact: { uz: "Aloqa", ru: "Контакты" },
  "Sign In": { uz: "Kirish", ru: "Войти" },
  "Sign Out": { uz: "Chiqish", ru: "Выйти" },
  "Create Account": { uz: "Hisob yaratish", ru: "Создать аккаунт" },
  "My Account": { uz: "Mening hisobim", ru: "Мой аккаунт" },
  "Admin Panel": { uz: "Admin panel", ru: "Админ-панель" },
  "Go to Admin Panel": { uz: "Admin panelga o‘tish", ru: "Перейти в админ-панель" },
  "Admin accounts use the admin panel": {
    uz: "Admin hisoblari admin panel orqali ishlaydi",
    ru: "Админ-аккаунты работают через админ-панель",
  },
  Loading: { uz: "Yuklanmoqda", ru: "Загрузка" },
  Search: { uz: "Qidirish", ru: "Поиск" },
  Wishlist: { uz: "Sevimlilar", ru: "Избранное" },
  Account: { uz: "Hisob", ru: "Аккаунт" },
  "Open menu": { uz: "Menyuni ochish", ru: "Открыть меню" },
  "Close menu": { uz: "Menyuni yopish", ru: "Закрыть меню" },
  "Close search": { uz: "Qidiruvni yopish", ru: "Закрыть поиск" },
  "Open cart": { uz: "Savatni ochish", ru: "Открыть корзину" },
  "Close cart": { uz: "Savatni yopish", ru: "Закрыть корзину" },
  "Close wishlist": { uz: "Sevimlilarni yopish", ru: "Закрыть избранное" },
  "Search chairs, tables, beds…": {
    uz: "Kreslo, stol, karavot qidirish…",
    ru: "Искать кресла, столы, кровати…",
  },
  Language: { uz: "Til", ru: "Язык" },
  "Edit profile": { uz: "Profilni tahrirlash", ru: "Редактировать профиль" },
  "Account settings": { uz: "Hisob sozlamalari", ru: "Настройки аккаунта" },
  Uzbek: { uz: "O‘zbekcha", ru: "Узбекский" },
  Russian: { uz: "Ruscha", ru: "Русский" },
  "O‘zbekcha": { uz: "O‘zbekcha", ru: "Узбекский" },
  Русский: { uz: "Ruscha", ru: "Русский" },

  // ── Footer ─────────────────────────────────────────────────────────────
  "Hand-crafted furniture for modern sanctuaries. Made slowly, in small batches, from responsibly sourced hardwood.":
    {
      uz: "Zamonaviy uylar uchun qo‘lda ishlangan mebel. Mas’uliyatli manbalardan olingan qattiq yog‘ochdan kichik partiyalarda, shoshilmasdan tayyorlanadi.",
      ru: "Мебель ручной работы для современных интерьеров. Создаётся небольшими партиями из ответственно заготовленной древесины.",
    },
  Shop: { uz: "Do‘kon", ru: "Магазин" },
  "All furniture": { uz: "Barcha mebel", ru: "Вся мебель" },
  "New arrivals": { uz: "Yangi kolleksiya", ru: "Новинки" },
  Company: { uz: "Kompaniya", ru: "Компания" },
  "About us": { uz: "Biz haqimizda", ru: "О нас" },
  "Delivery & returns": { uz: "Yetkazib berish va qaytarish", ru: "Доставка и возврат" },
  Newsletter: { uz: "Yangiliklar", ru: "Рассылка" },
  "Notes on craft, new pieces, and studio openings. Once a month.": {
    uz: "Hunarmandchilik, yangi kolleksiyalar va studiya yangiliklari. Oyiga bir marta.",
    ru: "О ремесле, новинках и событиях студии. Раз в месяц.",
  },
  "Your email": { uz: "Email manzilingiz", ru: "Ваш email" },
  "Thank you — you're on the list.": {
    uz: "Rahmat — ro‘yxatga qo‘shildingiz.",
    ru: "Спасибо — вы в списке.",
  },
  "Questions about a piece? Call us, write, or visit our showroom in Tashkent.": {
    uz: "Buyum haqida savolingiz bormi? Qo‘ng‘iroq qiling, yozing yoki Toshkentdagi showroomimizga tashrif buyuring.",
    ru: "Есть вопросы о мебели? Позвоните, напишите или загляните в наш шоурум в Ташкенте.",
  },
  "Call us": { uz: "Qo‘ng‘iroq qilish", ru: "Позвонить" },
  "Email us": { uz: "Email yozish", ru: "Написать email" },
  "Find us on Google Maps": { uz: "Google Maps’da topish", ru: "Найти в Google Maps" },
  "Payment methods": { uz: "To‘lov usullari", ru: "Способы оплаты" },
  "We accept": { uz: "Biz qabul qilamiz", ru: "Мы принимаем" },
  "© {year} Lumina Home. Tashkent, Uzbekistan.": {
    uz: "© {year} Lumina Home. Toshkent, O‘zbekiston.",
    ru: "© {year} Lumina Home. Ташкент, Узбекистан.",
  },

  // ── Cart / wishlist / auth dialog ──────────────────────────────────────
  "Your cart": { uz: "Savat", ru: "Корзина" },
  Cart: { uz: "Savat", ru: "Корзина" },
  "Your cart is quietly empty.": {
    uz: "Savatingiz hozircha bo‘sh.",
    ru: "Ваша корзина пока пуста.",
  },
  "Browse the collection": { uz: "Kolleksiyani ko‘rish", ru: "Смотреть коллекцию" },
  "Remove {name}": { uz: "{name}ni olib tashlash", ru: "Удалить {name}" },
  "+ Home assembly ({price})": {
    uz: "+ Uyda yig‘ish ({price})",
    ru: "+ Сборка на дому ({price})",
  },
  Subtotal: { uz: "Jami mahsulotlar", ru: "Промежуточный итог" },
  "Proceed to checkout": { uz: "To‘lovga o‘tish", ru: "Перейти к оформлению" },
  "Delivery and assembly calculated at checkout.": {
    uz: "Yetkazib berish va yig‘ish to‘lovda hisoblanadi.",
    ru: "Доставка и сборка рассчитываются при оформлении.",
  },
  "Decrease quantity": { uz: "Miqdorni kamaytirish", ru: "Уменьшить количество" },
  "Increase quantity": { uz: "Miqdorni oshirish", ru: "Увеличить количество" },
  "Your wishlist is empty.": {
    uz: "Sevimlilar ro‘yxati bo‘sh.",
    ru: "В избранном пока пусто.",
  },
  "Registration required": { uz: "Ro‘yxatdan o‘tish kerak", ru: "Требуется регистрация" },
  "You are not signed in yet. Please create an account to continue shopping.": {
    uz: "Siz hali tizimga kirmagansiz. Xaridni davom ettirish uchun avval ro‘yxatdan o‘ting.",
    ru: "Вы ещё не вошли. Чтобы продолжить покупки, создайте аккаунт.",
  },
  "Create an account": { uz: "Ro‘yxatdan o‘tish", ru: "Создать аккаунт" },

  // ── Home ───────────────────────────────────────────────────────────────
  "Crafted Comfort for Your Modern Sanctuary": {
    uz: "Zamonaviy uyingiz uchun qulaylik",
    ru: "Комфорт для вашего современного дома",
  },
  "Cozy, hand-finished furniture shaped from solid walnut and oak. Each piece is oiled by hand, built to soften with time, and delivered ready to live in.":
    {
      uz: "Qattiq yong‘oq va eman daraxtidan qo‘lda ishlangan, issiq va qulay mebel. Har bir buyum qo‘lda moylanadi, vaqt o‘tishi bilan yanada chiroyli bo‘ladi va uyingizga tayyor holda yetkaziladi.",
      ru: "Уютная мебель ручной работы из массива ореха и дуба. Каждое изделие вручную покрывается маслом, со временем становится только красивее и доставляется готовым к использованию.",
    },
  "Explore Collection": { uz: "Kolleksiyani ko‘rish", ru: "Смотреть коллекцию" },
  "Contact Us": { uz: "Biz bilan bog‘lanish", ru: "Связаться с нами" },
  Featured: { uz: "Tanlangan", ru: "Избранное" },
  "Nordic Walnut Chair": { uz: "Nordic yong‘oq kreslosi", ru: "Кресло Nordic из ореха" },
  "View piece": { uz: "Buyumni ko‘rish", ru: "Смотреть товар" },
  Scroll: { uz: "Pastga", ru: "Вниз" },
  "Browse by room": { uz: "Xona bo‘yicha tanlang", ru: "Выбрать по комнате" },
  "Rooms that breathe, pieces that stay": {
    uz: "Nafas oladigan xonalar, uzoq yashaydigan buyumlar",
    ru: "Комнаты, в которых легко дышится, и вещи, которые остаются",
  },
  "All categories": { uz: "Barcha toifalar", ru: "Все категории" },
  "Shop {category}": { uz: "{category} uchun xarid", ru: "Купить для: {category}" },
  "{category} furniture": { uz: "{category} mebeli", ru: "Мебель для: {category}" },
  "Best sellers": { uz: "Eng ko‘p sotilganlar", ru: "Хиты продаж" },
  "Loved in many homes": { uz: "Ko‘plab uylarda sevilgan", ru: "Любимые во многих домах" },
  "Shop all": { uz: "Barchasini ko‘rish", ru: "Смотреть всё" },
  "Scroll left": { uz: "Chapga surish", ru: "Прокрутить влево" },
  "Scroll right": { uz: "O‘ngga surish", ru: "Прокрутить вправо" },
  "Why Lumina Home": { uz: "Nega Lumina Home?", ru: "Почему Lumina Home?" },
  "Crafted with care, delivered with heart": {
    uz: "Mehr bilan yaratilgan, mehr bilan yetkaziladi",
    ru: "Создано с заботой, доставлено с любовью",
  },
  "Every piece we make is built to last — from materials that matter, by hands that care, for homes that deserve the best.":
    {
      uz: "Biz yaratgan har bir buyum uzoq yashaydi — muhim materiallardan, mehrli qo‘llar bilan, eng yaxshisiga loyiq uylar uchun.",
      ru: "Каждое изделие создаётся надолго — из достойных материалов, заботливыми руками, для домов, которые заслуживают лучшего.",
    },
  "Free Delivery": { uz: "Bepul yetkazib berish", ru: "Бесплатная доставка" },
  "On every order across Uzbekistan.": {
    uz: "O‘zbekiston bo‘ylab har bir buyurtmaga.",
    ru: "На каждый заказ по Узбекистану.",
  },
  "2-Year Warranty": { uz: "2 yillik kafolat", ru: "Гарантия 2 года" },
  "Joinery and finish fully covered.": {
    uz: "Birlashmalar va qoplama to‘liq kafolatlangan.",
    ru: "Соединения и отделка полностью покрыты гарантией.",
  },
  "Sustainable Wood": { uz: "Barqaror yog‘och", ru: "Ответственная древесина" },
  "FSC-certified walnut and oak.": {
    uz: "FSC sertifikatiga ega yong‘oq va eman.",
    ru: "Орех и дуб с сертификатом FSC.",
  },
  "Custom Dimensions": { uz: "Individual o‘lchamlar", ru: "Индивидуальные размеры" },
  "Made to your room, assembled at home.": {
    uz: "Xonangizga moslab tayyorlanadi, uyda yig‘iladi.",
    ru: "Изготавливается под вашу комнату, собирается на дому.",
  },
  // ── FAQ ─────────────────────────────────────────────────────────────────
  FAQ: { uz: "Savollar", ru: "Вопросы" },
  "Questions, answered simply": {
    uz: "Savollar, sodda javoblar",
    ru: "Вопросы и простые ответы",
  },
  "Everything you might want to know before making your first piece part of the home.": {
    uz: "Birinchi buyuningiz haqida oldin boshqa savollaringizni ham qoldirmoqchimisiz.",
    ru: "Если вы хотите узнать что-то ещё до того, как ваше первое изделие станет частью дома.",
  },
  "How long does delivery take?": {
    uz: "Yetkazib berish qanchida davom etadi?",
    ru: "Сколько занимает доставка?",
  },
  "Delivery and assembly across Uzbekistan take 7–14 days. Every order is fully covered by free delivery.":
    {
      uz: "O‘zbekiston bo‘ylab yetkazib berish va yig‘ilish 7–14 kun gacha davom etadi. Har bir buyurtma bepul yetkazib berish xizmatiga kafolatlangan.",
      ru: "Доставка и сборка по всему Узбекистану занимают 7–14 дней. Все заказы полностью покрываются бесплатной доставкой.",
    },
  "Are the dimensions really custom?": {
    uz: "Olchamlar haqiqiy holda individualmi?",
    ru: "Размеры действительно индивидуальны?",
  },
  "Yes — every dining table, desk or bed is made to your room measurements and assembled at home.":
    {
      uz: "Ha — har bir usxanalar, stol yoki karavot sizning xonangizga mos buyumlar holda tayyorlanadi va uyda yig‘iladi.",
      ru: "Да — каждая обеденная столешница, стол или кровать изготавливается под размеры вашей комнаты и собирается дома.",
    },
  "What wood do you use?": {
    uz: "Qanday yog‘och ishlatamiz?",
    ru: "Какой деревянный материал вы используете?",
  },
  "Solid walnut and oak, FSC-certified, finished with hand-applied natural oils.": {
    uz: "Qattiq yong‘oq va eman, FSC sertifikatli, qo‘lda tabiiy moylar bilan ustalangan.",
    ru: "Массивный орех и дуб с сертификатом FSC, обработанный вручную натуральными маслами.",
  },
  "How long does the warranty last?": {
    uz: "Kafolat qanchida ishlatiladi?",
    ru: "Как долго действует гарантия?",
  },
  "Two years covering joinery and the hand-finished surfaces.": {
    uz: "Birlashmalar va qo‘lda ishlangan yuzliklar uchun 2 yil kafolat.",
    ru: "Гарантия 2 года покрывает соединения и ручную отделку.",
  },
  "How do I care for my furniture?": {
    uz: "Mebelga qanday parvarish qilamiz?",
    ru: "Как ухаживать за мебелью?",
  },
  "Dust with a soft dry cloth, avoid harsh chemicals, and re-apply natural oil once a year.": {
    uz: "Yumshoq namliqcha yuyib, qo‘qband bo‘lmagan moylarni ishlatib, yiliga bir marta tabiiy moyni qayta qo‘shish kerak.",
    ru: "Протирайте мягкой сухой тканью, избегайте агрессивных химикатов и раз в год наносите натуральное масло.",
  },

  // ── Categories / catalog ───────────────────────────────────────────────
  "The collection": { uz: "Kolleksiya", ru: "Коллекция" },
  "Every piece, one place": { uz: "Barcha buyumlar bir joyda", ru: "Все изделия в одном месте" },
  "{count} pieces, hand-finished in our Tashkent workshop.": {
    uz: "Toshkent ustaxonamizda qo‘lda ishlangan {count} ta buyum.",
    ru: "{count} изделий ручной работы из нашей мастерской в Ташкенте.",
  },
  Category: { uz: "Toifa", ru: "Категория" },
  "Up to {price}": { uz: "{price} gacha", ru: "До {price}" },
  Material: { uz: "Materiall", ru: "Материал" },
  Type: { uz: "Turi", ru: "Тип" },
  Colour: { uz: "Rangi", ru: "Цвет" },
  Size: { uz: "O‘lchami", ru: "Размер" },
  Price: { uz: "Narxi", ru: "Цена" },
  Description: { uz: "Tavsif", ru: "Описание" },
  Availability: { uz: "Mavjudligi", ru: "Наличие" },
  "In stock": { uz: "Omborda bor", ru: "В наличии" },
  "Pre-order": { uz: "Oldindan buyurtma", ru: "Предзаказ" },
  "{count} results": { uz: "{count} ta natija", ru: "{count} результатов" },
  "Quick view": { uz: "Tezkor ko‘rish", ru: "Быстрый просмотр" },
  "No pieces match these filters yet.": {
    uz: "Bu filtrlash bo‘yicha buyum topilmadi.",
    ru: "По этим фильтрам пока ничего не найдено.",
  },
  "No products found for your search.": {
    uz: "Qidiruv bo‘yicha mahsulot topilmadi.",
    ru: "По вашему запросу ничего не найдено.",
  },
  "View full details": { uz: "To‘liq ma’lumot", ru: "Подробнее" },
  "Close quick view": { uz: "Tezkor ko‘rishni yopish", ru: "Закрыть быстрый просмотр" },
  "Maximum price": { uz: "Maksimal narx", ru: "Максимальная цена" },
  "Four rooms, one quiet language": {
    uz: "To‘rt xona, bitta sokin til",
    ru: "Четыре комнаты, один спокойный язык",
  },
  "{count} pieces": { uz: "{count} ta buyum", ru: "{count} изделий" },
  "Living Room": { uz: "Mehmonxona", ru: "Гостиная" },
  Bedroom: { uz: "Yotoqxona", ru: "Спальня" },
  "Dining Room": { uz: "Oshxona", ru: "Столовая" },
  "Home Office": { uz: "Uy ofisi", ru: "Домашний офис" },
  "Low seating, soft bouclé and warm walnut for slow evenings.": {
    uz: "Sekin oqshomlar uchun past o‘rindiqlar, yumshoq bukle va issiq yong‘oq.",
    ru: "Низкая посадка, мягкий букле и тёплый орех для неспешных вечеров.",
  },
  "Quiet platform beds and linen armchairs built for deep rest.": {
    uz: "Chuqur dam olish uchun sokin platformali karavotlar va zig‘ir kreslolar.",
    ru: "Тихие кровати-платформы и льняные кресла для глубокого отдыха.",
  },
  "Oval oak tables and slatted storage made for long dinners.": {
    uz: "Uzoq kechki ovqatlar uchun oval eman stollar va panjarali saqlash mebellari.",
    ru: "Овальные дубовые столы и реечные системы хранения для долгих ужинов.",
  },
  "Focused desks and saddle-leather seating for daylight hours.": {
    uz: "Kunduzgi ish uchun qulay stollar va saddle-charm o‘rindiqlar.",
    ru: "Удобные столы и кресла из седельной кожи для работы при дневном свете.",
  },

  // ── Product page ───────────────────────────────────────────────────────
  Photos: { uz: "Rasmlar", ru: "Фото" },
  "3D view": { uz: "3D ko‘rinish", ru: "3D-вид" },
  "360° view loading": { uz: "360° ko‘rinish yuklanmoqda", ru: "Загрузка 360°-вида" },
  "Dimensions & specifications": {
    uz: "O‘lchamlar va xususiyatlar",
    ru: "Размеры и характеристики",
  },
  "Width × Height × Depth: {width} × {height} × {depth} cm": {
    uz: "Kenglik × Balandlik × Chuqurlik: {width} × {height} × {depth} sm",
    ru: "Ширина × Высота × Глубина: {width} × {height} × {depth} см",
  },
  "Primary material: {material}": {
    uz: "Asosiy material: {material}",
    ru: "Основной материал: {material}",
  },
  "Frame: kiln-dried hardwood, mortise-and-tenon joinery": {
    uz: "Karkas: pechda quritilgan qattiq yog‘och, mortise-tenon birikmasi",
    ru: "Каркас: высушенная в печи древесина, соединение шип-паз",
  },
  "Finish: plant-based hardwax oil": {
    uz: "Qoplama: o‘simlik asosidagi qattiq moy",
    ru: "Отделка: масло-воск на растительной основе",
  },
  "Care instructions": { uz: "Parvarish bo‘yicha ko‘rsatma", ru: "Уход" },
  "Dust with a dry cloth. Wipe spills immediately and re-oil the wood once a year. Keep out of direct sunlight and away from radiators to protect the grain.":
    {
      uz: "Quruq mato bilan changini oling. To‘kilgan suyuqlikni darhol artib tashlang va yiliga bir marta yog‘ochni moylang. Yog‘och teksturasini himoya qilish uchun to‘g‘ridan-to‘g‘ri quyosh nuri va radiatorlardan uzoqroq saqlang.",
      ru: "Протирайте сухой тканью. Сразу убирайте пролитое и раз в год обновляйте масло. Берегите от прямых солнечных лучей и радиаторов.",
    },
  "In stock · ships in 3–5 days": {
    uz: "Omborda bor · 3–5 kunda yetkaziladi",
    ru: "В наличии · доставка за 3–5 дней",
  },
  "Pre-order · ships in 4 weeks": {
    uz: "Oldindan buyurtma · 4 haftada yetkaziladi",
    ru: "Предзаказ · доставка через 4 недели",
  },
  "Wood finish": { uz: "Yog‘och qoplamasi", ru: "Отделка дерева" },
  "Fabric / colour — {name}": { uz: "Mato / rang — {name}", ru: "Ткань / цвет — {name}" },
  "Add Home Assembly (+{price})": {
    uz: "Uyda yig‘ishni qo‘shish (+{price})",
    ru: "Добавить сборку на дому (+{price})",
  },
  "Add to cart": { uz: "Savatga qo‘shish", ru: "В корзину" },
  "Buy now": { uz: "Hozir sotib olish", ru: "Купить сейчас" },
  "Free delivery across Uzbekistan · 2-year warranty": {
    uz: "O‘zbekiston bo‘ylab bepul yetkazib berish · 2 yillik kafolat",
    ru: "Бесплатная доставка по Узбекистану · гарантия 2 года",
  },
  "Free delivery across Uzbekistan": {
    uz: "O‘zbekiston bo‘ylab bepul yetkazib berish",
    ru: "Бесплатная доставка по Узбекистану",
  },
  "Ships in 3–5 days": { uz: "3–5 kunda yetkaziladi", ru: "Доставка в 3–5 дней" },
  "Ships in 4 weeks": { uz: "4 haftada yetkaziladi", ru: "Доставка через 4 недели" },
  "Delivery information": { uz: "Yetkazib berish ma’lumoti", ru: "Информация о доставке" },
  "Free standard delivery in 3–5 working days within Tashkent, 5–9 days elsewhere in Uzbekistan. Express with in-home assembly available at checkout.":
    {
      uz: "Toshkent ichida 3–5 ish kunida bepul standart yetkazib berish, O‘zbekistonning boshqa hududlariga 5–9 kun. Tezkor yetkazib berish va uyda yig‘ish to‘lovda mavjud.",
      ru: "Бесплатная стандартная доставка по Ташкенту за 3–5 рабочих дней, по остальному Узбекистану — 5–9 дней. Экспресс-доставка со сборкой доступна при оформлении.",
    },
  Reviews: { uz: "Sharhlar", ru: "Отзывы" },
  "{rating} out of 5": { uz: "5 dan {rating}", ru: "{rating} из 5" },
  "{count} verified buyers": {
    uz: "{count} ta tasdiqlangan xaridor",
    ru: "{count} проверенных покупателей",
  },
  "View image {index}": { uz: "{index}-rasmni ko‘rish", ru: "Посмотреть изображение {index}" },
  "Add to wishlist": { uz: "Sevimlilarga qo‘shish", ru: "Добавить в избранное" },
  "Remove from wishlist": { uz: "Sevimlilardan olib tashlash", ru: "Удалить из избранного" },
  "{count} reviews": { uz: "{count} ta sharh", ru: "{count} отзывов" },

  // ── Reviews ─────────────────────────────────────────────────────────────
  "Write a review": { uz: "Sharh yozish", ru: "Написать отзыв" },
  "Rate this product": { uz: "Shu maxsulotni sharhlang", ru: "Оцените этот товар" },
  "Write your review": { uz: "Izohingizni yozing", ru: "Напишите ваш отзыв" },
  "Sign in to rate this product": {
    uz: "Bu mahsulotni baholash uchun tizimga kiring.",
    ru: "Войдите, чтобы оценить этот товар.",
  },
  "Your rating": { uz: "Sizning bahoyingiz", ru: "Ваша оценка" },
  "Write the first review": { uz: "Birinchi sharhni yozish", ru: "Написать первый отзыв" },
  "Edit your review": { uz: "Sharhni tahrirlash", ru: "Редактировать отзыв" },
  "How do you like {name}?": {
    uz: "{name} qanday yoqdi?",
    ru: "Как вам {name}?",
  },
  "Your rating helps other people choose the right piece.": {
    uz: "Sizning bahoyingiz boshqalarga to‘g‘ri mebelni tanlashda yordam beradi.",
    ru: "Ваша оценка поможет другим выбрать нужную вещь.",
  },
  "Sign in to rate this piece and share your experience.": {
    uz: "Bu mebelni baholash va tajribangizni ulashish uchun tizimga kiring.",
    ru: "Войдите, чтобы оценить вещь и поделиться опытом.",
  },
  "Only signed-in customers can leave a rating.": {
    uz: "Faqat tizimga kiringan mijozlar baho qo‘ya oladi.",
    ru: "Оценку могут оставить только авторизованные покупатели.",
  },
  "Tell us about the piece — what did you like?": {
    uz: "Mebel haqida yozing — nima yoqdi?",
    ru: "Расскажите о вещи — что понравилось?",
  },
  "Your review will be published with your name.": {
    uz: "Sharhingiz ismingiz bilan e’lon qilinadi.",
    ru: "Ваш отзыв будет опубликован с вашим именем.",
  },
  "Please choose a rating": {
    uz: "Iltimos, bahoni tanlang",
    ru: "Пожалуйста, выберите оценку",
  },
  "Rate {count} out of 5": { uz: "5 dan {count}", ru: "{count} из 5" },
  "{count} out of 5": { uz: "5 dan {count}", ru: "{count} из 5" },
  "Thank you! Your review has been published.": {
    uz: "E’tiboringiz uchun rahmat! Sharhingiz e’lon qilindi.",
    ru: "Спасибо! Ваш отзыв опубликован.",
  },
  "Failed to send review": {
    uz: "Sharhni yuborishda xatolik yuz berdi",
    ru: "Не удалось отправить отзыв",
  },
  Later: { uz: "Keyinroq", ru: "Позже" },
  Rate: { uz: "Baholash", ru: "Оценить" },
  "Lumina customer": { uz: "Lumina mijozi", ru: "Покупатель Lumina" },
  "No reviews yet": { uz: "Hali sharhlar yo‘q", ru: "Пока нет отзывов" },
  "No written reviews for this piece yet. If it is part of your home, tell other people how it feels.":
    {
      uz: "Bu mebel uchun hozircha yozilgan sharhlar yo‘q. Agar u sizning uyingizda bo‘lsa, boshqalarga hisobingizni aytib bering.",
      ru: "Для этой вещи пока нет отзывов. Если она живёт в вашем доме — расскажите другим о впечатлениях.",
    },

  // ── Checkout ───────────────────────────────────────────────────────────
  Checkout: { uz: "To‘lov", ru: "Оформление" },
  "Almost home": { uz: "Uyingizga bir qadam", ru: "Почти дома" },
  "Shipping details": { uz: "Yetkazib berish ma’lumotlari", ru: "Данные доставки" },
  "First name": { uz: "Ism", ru: "Имя" },
  "Last name": { uz: "Familiya", ru: "Фамилия" },
  Email: { uz: "Email", ru: "Email" },
  "Your account email": { uz: "Hisobingiz emaili", ru: "Email вашего аккаунта" },
  Address: { uz: "Manzil", ru: "Адрес" },
  City: { uz: "Shahar", ru: "Город" },
  "Location on map": {
    uz: "Manzilni xaritada belgilang",
    ru: "Укажите адрес на карте",
  },
  "Click on the map or drag the marker to set your exact location.": {
    uz: "Aniq manzilni belgilash uchun xaritani bosing yoki markerni sudrang.",
    ru: "Нажмите на карту или перетащите маркер, чтобы указать точное местоположение.",
  },
  "Delivery method": { uz: "Yetkazib berish usuli", ru: "Способ доставки" },
  "Standard delivery": { uz: "Standart yetkazib berish", ru: "Стандартная доставка" },
  "3–5 working days": { uz: "3–5 ish kuni", ru: "3–5 рабочих дней" },
  "Express + assembly": { uz: "Tezkor + yig‘ish", ru: "Экспресс + сборка" },
  "Next day, assembled in home": {
    uz: "Ertasi kuni, uyda yig‘iladi",
    ru: "На следующий день, со сборкой на дому",
  },
  Free: { uz: "Bepul", ru: "Бесплатно" },
  "Place order · {total}": { uz: "Buyurtma berish · {total}", ru: "Оформить заказ · {total}" },
  "Placing order…": { uz: "Buyurtma yaratilmoqda…", ru: "Оформляем заказ…" },
  "Order summary": { uz: "Buyurtma tafsilotlari", ru: "Детали заказа" },
  "Your cart is empty.": { uz: "Savatingiz bo‘sh.", ru: "Ваша корзина пуста." },
  Delivery: { uz: "Yetkazib berish", ru: "Доставка" },
  Total: { uz: "Jami", ru: "Итого" },
  Payment: { uz: "To‘lov", ru: "Оплата" },
  Click: { uz: "Click", ru: "Click" },
  Payme: { uz: "Payme", ru: "Payme" },
  "Cash on delivery": { uz: "Yetkazib berishda naqd pul", ru: "Наличными при доставке" },
  "orders selected": { uz: "ta buyurtma tanlandi", ru: "заказов выбрано" },
  "{count} orders updated": {
    uz: "{count} ta buyurtma yangilandi",
    ru: "Обновлено заказов: {count}",
  },
  Showing: { uz: "Ko'rsatilmoqda", ru: "Показано" },
  of: { uz: "dan", ru: "из" },
  "Previous page": { uz: "Oldingi sahifa", ru: "Предыдущая страница" },
  "Next page": { uz: "Keyingi sahifa", ru: "Следующая страница" },
  Cash: { uz: "Naqd pul", ru: "Наличные" },
  "Card payment": { uz: "Karta orqali to‘lov", ru: "Оплата картой" },
  "Pay online": { uz: "Onlayn to‘lash", ru: "Оплатить онлайн" },
  "Order placed": { uz: "Buyurtma qabul qilindi", ru: "Заказ оформлен" },
  "Thank you. Our workshop will call you within a few hours to confirm delivery and assembly.": {
    uz: "Rahmat. Ustaxonamiz yetkazib berish va yig‘ishni tasdiqlash uchun bir necha soat ichida siz bilan bog‘lanadi.",
    ru: "Спасибо. Наша мастерская свяжется с вами в течение нескольких часов, чтобы подтвердить доставку и сборку.",
  },
  "Continue shopping": { uz: "Xaridni davom ettirish", ru: "Продолжить покупки" },
  "Failed to place order": { uz: "Buyurtma yaratilmadi", ru: "Не удалось оформить заказ" },
  "Online payment is not configured yet.": {
    uz: "Onlayn to‘lov hali sozlanmagan.",
    ru: "Онлайн-оплата пока не настроена.",
  },
  "Choose another payment method or contact us.": {
    uz: "Boshqa to‘lov usulini tanlang yoki biz bilan bog‘laning.",
    ru: "Выберите другой способ оплаты или свяжитесь с нами.",
  },
  "Payment status": { uz: "To‘lov holati", ru: "Статус оплаты" },
  "Awaiting payment": { uz: "To‘lov kutilmoqda", ru: "Ожидает оплаты" },
  Paid: { uz: "To‘langan", ru: "Оплачено" },
  Unpaid: { uz: "To‘lanmagan", ru: "Не оплачено" },
  Failed: { uz: "Muvaffaqiyatsiz", ru: "Ошибка" },
  Refunded: { uz: "Qaytarilgan", ru: "Возвращено" },
  "Payment successful": { uz: "To‘lov muvaffaqiyatli", ru: "Оплата прошла успешно" },
  "Payment failed": { uz: "To‘lov amalga oshmadi", ru: "Оплата не прошла" },
  "Payment pending": { uz: "To‘lov kutilmoqda", ru: "Оплата ожидается" },
  "We are checking your payment. This page will update automatically.": {
    uz: "To‘lovingiz tekshirilmoqda. Sahifa avtomatik yangilanadi.",
    ru: "Проверяем оплату. Страница обновится автоматически.",
  },
  "Your order has been paid. We will contact you to confirm delivery.": {
    uz: "Buyurtmangiz to‘landi. Yetkazib berishni tasdiqlash uchun bog‘lanamiz.",
    ru: "Заказ оплачен. Мы свяжемся с вами для подтверждения доставки.",
  },
  "The payment was not completed. You can try again from your account.": {
    uz: "To‘lov tugallanmadi. Hisobingizdan qayta urinib ko‘rishingiz mumkin.",
    ru: "Оплата не завершена. Вы можете повторить попытку из личного кабинета.",
  },
  "Order number": { uz: "Buyurtma raqami", ru: "Номер заказа" },
  Amount: { uz: "Summa", ru: "Сумма" },
  "Back to account": { uz: "Hisobga qaytish", ru: "Вернуться в аккаунт" },
  "Back to catalog": { uz: "Katalogga qaytish", ru: "Вернуться в каталог" },
  "Pay with Click": { uz: "Click orqali to‘lash", ru: "Оплатить через Click" },
  "Pay with Payme": { uz: "Payme orqali to‘lash", ru: "Оплатить через Payme" },
  "Continue with cash on delivery": {
    uz: "Naqd pul bilan davom etish",
    ru: "Продолжить с оплатой наличными",
  },
  "Online payment": { uz: "Onlayn to‘lov", ru: "Онлайн-оплата" },
  "Visa / bank card": { uz: "Visa / bank kartasi", ru: "Visa / банковская карта" },
  "Payments are processed securely by the selected provider.": {
    uz: "To‘lovlar tanlangan provayder tomonidan xavfsiz amalga oshiriladi.",
    ru: "Платежи безопасно обрабатываются выбранным провайдером.",
  },

  // ── Login / register ───────────────────────────────────────────────────
  "Welcome back to Lumina": { uz: "Lumina’ga xush kelibsiz", ru: "С возвращением в Lumina" },
  Password: { uz: "Parol", ru: "Пароль" },
  "Signing in...": { uz: "Kirilmoqda…", ru: "Входим…" },
  "Don't have an account?": { uz: "Hisobingiz yo‘qmi?", ru: "Нет аккаунта?" },
  "Create one": { uz: "Ro‘yxatdan o‘ting", ru: "Создайте его" },
  "Join the Lumina family": {
    uz: "Lumina oilasiga qo‘shiling",
    ru: "Присоединяйтесь к семье Lumina",
  },
  Name: { uz: "Ism", ru: "Имя" },
  "Creating account...": { uz: "Hisob yaratilmoqda…", ru: "Создаём аккаунт…" },
  "Already have an account?": { uz: "Hisobingiz bormi?", ru: "Уже есть аккаунт?" },
  "Sign in": { uz: "Kirish", ru: "Войти" },
  "Admin accounts cannot sign in here": {
    uz: "Admin hisoblari bu yerga kira olmaydi",
    ru: "Админ-аккаунты не могут входить здесь",
  },
  "Admin accounts cannot be created here": {
    uz: "Admin hisoblarini bu yerda yaratib bo‘lmaydi",
    ru: "Админ-аккаунты нельзя создать здесь",
  },
  "Login failed": { uz: "Kirish amalga oshmadi", ru: "Не удалось войти" },

  // ── Admin panel ─────────────────────────────────────────────────────────
  "Welcome back": { uz: "Xush kelibsiz", ru: "С возвращением" },
  "Sign in to manage your store": {
    uz: "Do‘koningizni boshqarish uchun tizimga kiring",
    ru: "Войдите, чтобы управлять магазином",
  },
  Login: { uz: "Login", ru: "Логин" },
  "Sign in to dashboard": {
    uz: "Boshqaruvga kirish",
    ru: "Войти в панель управления",
  },
  "← Back to Lumina store": {
    uz: "← Lumina do‘koniga qaytish",
    ru: "← Назад в магазин Lumina",
  },
  "This account does not have admin access": {
    uz: "Bu akkauntga admin huquqi yo‘q",
    ru: "У этой учётной записи нет прав администратора",
  },
  "Crafting warmth for modern homes.": {
    uz: "Zamonaviy uylar uchun iliq mebel yasash.",
    ru: "Создаём тёплые вещи для современных домов.",
  },
  "Orders, customers and messages — all in one place.": {
    uz: "Buyurtmalar, mijozlar va xabarlar — bitta joyda.",
    ru: "Заказы, клиенты и сообщения — в одном месте.",
  },
  "Sign in with Google": { uz: "Google orqali kirish", ru: "Войти через Google" },
  "Sign up with Google": {
    uz: "Google orqali hisob yarating",
    ru: "Зарегистрироваться через Google",
  },
  Or: { uz: "Yoki", ru: "Ile" },
  "Google sign-in failed": {
    uz: "Google orqali kirish amalga oshmadi",
    ru: "Не удалось войти через Google",
  },
  "Registration failed": {
    uz: "Ro‘yxatdan o‘tish amalga oshmadi",
    ru: "Не удалось зарегистрироваться",
  },
  "Invalid login or password": {
    uz: "Login yoki parol noto‘g‘ri",
    ru: "Неверный логин или пароль",
  },
  "Too many failed login attempts": {
    uz: "Ketma-ket juda ko‘p xato urinish. Hisob vaqtincha bloklandi",
    ru: "Слишком много неудачных попыток входа. Аккаунт временно заблокирован",
  },
  "Try again in {time}": {
    uz: "{time} dan keyin qayta urinib ko‘ring",
    ru: "Повторите попытку через {time}",
  },
  "{count} attempts left": {
    uz: "{count} ta urinish qoldi",
    ru: "Осталось попыток: {count}",
  },
  "Account temporarily locked": {
    uz: "Hisob vaqtincha bloklangan",
    ru: "Аккаунт временно заблокирован",
  },
  "Admin accounts must use the admin login": {
    uz: "Admin hisoblari admin kirish sahifasidan foydalanishi kerak",
    ru: "Админ-аккаунты должны входить через админ-страницу",
  },
  "Email already registered": {
    uz: "Bu email allaqachon ro‘yxatdan o‘tgan",
    ru: "Этот email уже зарегистрирован",
  },
  "Current password is incorrect": {
    uz: "Joriy parol noto‘g‘ri",
    ru: "Текущий пароль неверен",
  },
  "Password is incorrect": { uz: "Parol noto‘g‘ri", ru: "Неверный пароль" },
  "User not found": { uz: "Foydalanuvchi topilmadi", ru: "Пользователь не найден" },
  "Email is required": { uz: "Email kiritilishi shart", ru: "Укажите email" },
  "Please enter a valid email address": {
    uz: "Iltimos, to‘g‘ri email manzil kiriting",
    ru: "Введите корректный адрес email",
  },
  "Order can no longer be cancelled": {
    uz: "Buyurtmani endi bekor qilib bo‘lmaydi",
    ru: "Заказ больше нельзя отменить",
  },
  "Paid orders cannot be cancelled online. Please contact us to arrange a refund.": {
    uz: "To‘langan buyurtmalarni onlayn bekor qilib bo‘lmaydi. Pulni qaytarish uchun biz bilan bog‘laning.",
    ru: "Оплаченные заказы нельзя отменить онлайн. Свяжитесь с нами для возврата средств.",
  },
  "Cancelled orders cannot be paid": {
    uz: "Bekor qilingan buyurtma uchun to‘lov qilib bo‘lmaydi",
    ru: "Отменённый заказ нельзя оплатить",
  },
  "This order has already been paid": {
    uz: "Bu buyurtma allaqachon to‘langan",
    ru: "Этот заказ уже оплачен",
  },
  "This order does not use online payment": {
    uz: "Bu buyurtma onlayn to‘lovdan foydalanmaydi",
    ru: "Этот заказ не использует онлайн-оплату",
  },
  "Payme is not configured yet": {
    uz: "Payme hali sozlanmagan",
    ru: "Payme ещё не настроен",
  },
  "Click is not configured yet": {
    uz: "Click hali sozlanmagan",
    ru: "Click ещё не настроен",
  },
  "Invalid product in order": {
    uz: "Buyurtmada noto‘g‘ri mahsulot bor",
    ru: "В заказе указан неверный товар",
  },
  "Internal server error": {
    uz: "Serverda xatolik yuz berdi. Iltimos, keyinroq urinib ko‘ring.",
    ru: "Внутренняя ошибка сервера. Попробуйте позже.",
  },
  "Bringing Warmth to Every Home": {
    uz: "Har bir uyga iliqlik olib kelamiz",
    ru: "Приносим тепло в каждый дом",
  },
  "Handcrafted hardwood furniture for modern sanctuaries — sofas, beds, dining tables and more.": {
    uz: "Zamonaviy uylar uchun qo‘lda ishlangan qattiq yog‘och mebel — divanlar, karavotlar, ovqat stollari va boshqalar.",
    ru: "Мебель ручной работы из массива для современных интерьеров — диваны, кровати, обеденные столы и другое.",
  },
  "Join the Lumina Family": {
    uz: "Lumina oilasiga qo‘shiling",
    ru: "Присоединяйтесь к семье Lumina",
  },
  "Create your account and explore our handcrafted collection.": {
    uz: "Hisob yarating va qo‘lda ishlangan kolleksiyamizni kashf eting.",
    ru: "Создайте аккаунт и откройте нашу коллекцию ручной работы.",
  },

  // ── Contact ────────────────────────────────────────────────────────────
  "Come sit with the wood": {
    uz: "Yog‘och bilan birga dam oling",
    ru: "Проведите время с деревом",
  },
  Showroom: { uz: "Showroom", ru: "Шоурум" },
  Call: { uz: "Qo‘ng‘iroq", ru: "Звонок" },
  "Custom work": { uz: "Individual buyurtma", ru: "Индивидуальный заказ" },
  "Send your room dimensions and we'll draft a piece scaled to the space, usually within five working days.":
    {
      uz: "Xonangiz o‘lchamlarini yuboring — biz odatda besh ish kuni ichida joyga mos buyum loyihasini tayyorlaymiz.",
      ru: "Отправьте размеры комнаты — обычно в течение пяти рабочих дней мы подготовим проект изделия под ваше пространство.",
    },
  Message: { uz: "Xabar", ru: "Сообщение" },
  "Sending…": { uz: "Yuborilmoqda…", ru: "Отправляем…" },
  "Send message": { uz: "Xabar yuborish", ru: "Отправить сообщение" },
  "Thank you — we'll reply within one working day.": {
    uz: "Rahmat — bir ish kuni ichida javob beramiz.",
    ru: "Спасибо — ответим в течение одного рабочего дня.",
  },
  "Please enter a complete and valid phone number (+998 ** *** ** **)": {
    uz: "Iltimos, to‘liq va to‘g‘ri telefon raqamini kiriting (+998 ** *** ** **)",
    ru: "Пожалуйста, введите полный и правильный номер телефона (+998 ** *** ** **)",
  },
  "Failed to send": { uz: "Yuborib bo‘lmadi", ru: "Не удалось отправить" },
  "Get in Touch": { uz: "Biz bilan bog‘lashish", ru: "Связаться с нами" },
  "Biz bilan bog‘laning": { uz: "Biz bilan bog‘laning", ru: "Свяжитесь с нами" },
  "Office Location": { uz: "Ofis joyi", ru: "Офис" },
  "Visit the showroom in Tashkent or write to us — custom furniture made to order.": {
    uz: "Toshkentdagi showroomni ziyorat eting yoki bizga yozing — qattiq yog‘och va eman dan tayyorlangan buyumlar.",
    ru: "Посетите шоурум в Ташкенте или напишите нам — индивидуальная мебель из массива дуба и ореха.",
  },

  // ── About ──────────────────────────────────────────────────────────────
  "Since 2011": { uz: "2011 yildan beri", ru: "С 2011 года" },
  "Our Story": { uz: "Bizning tariximiz", ru: "Наша история" },
  "A small workshop in Tashkent making slow, warm furniture from responsibly sourced hardwood.": {
    uz: "Toshkentdagi kichik ustaxona: mas’uliyatli manbalardan olingan qattiq yog‘ochdan shoshilmasdan, issiq mebel yaratamiz.",
    ru: "Небольшая мастерская в Ташкенте: создаём тёплую мебель без спешки из ответственно заготовленной древесины.",
  },
  "The beginning": { uz: "Boshlanish", ru: "Начало" },
  "One table at a time": { uz: "Bir vaqtda bitta stol", ru: "Один стол за раз" },
  "Lumina Home began in a two-bench workshop with a single commission: a walnut dining table for a family of six. Fourteen years later we still build in small batches, sanding through four grits, dry-fitting every joint, and finishing with a plant-based oil that lets the grain breathe.":
    {
      uz: "Lumina Home ikki dastgohli ustaxonada bitta buyurtmadan boshlangan: olti kishilik oila uchun yong‘oq ovqat stoli. O‘n to‘rt yil o‘tib ham kichik partiyalarda ishlaymiz: to‘rt xil abraziv bilan silliqlaymiz, har bir birikmani quruq holda sinab ko‘ramiz va yog‘och teksturasi nafas olishi uchun o‘simlik asosidagi moy bilan qoplaymiz.",
      ru: "Lumina Home началась в мастерской с двумя верстаками с одного заказа: обеденного стола из ореха для семьи из шести человек. Четырнадцать лет спустя мы по-прежнему работаем небольшими партиями: шлифуем в четыре этапа, проверяем каждое соединение и покрываем маслом на растительной основе, чтобы текстура дерева дышала.",
    },
  "We source FSC-certified walnut and oak, upholster with natural bouclé and full-grain leather, and design each piece to be repaired rather than replaced.":
    {
      uz: "FSC sertifikatiga ega yong‘oq va eman ishlatamiz, tabiiy bukle va to‘liq donali charm bilan qoplaymiz, har bir buyumni almashtirish emas, ta’mirlash uchun loyihalaymiz.",
      ru: "Используем орех и дуб с сертификатом FSC, натуральное букле и кожу полного дубления, проектируем каждое изделие так, чтобы его можно было отремонтировать, а не заменить.",
    },
  "Lumina in numbers": { uz: "Lumina raqamlarda", ru: "Lumina в цифрах" },
  "Numbers that tell": { uz: "Hikoyamizni", ru: "Цифры, которые" },
  "our story": { uz: "aytadigan raqamlar", ru: "говорят о нас" },
  "Fourteen years, nine pairs of hands, and one standard: furniture worth keeping.": {
    uz: "O‘n to‘rt yil, to‘qqiz juft qo‘l va bitta mezon: avlodlarga qoladigan mebel.",
    ru: "Четырнадцать лет, девять пар рук и один стандарт: мебель, которую стоит сохранить.",
  },
  "Years of making": { uz: "Yillik tajriba", ru: "Лет работы" },
  "Since 2011, one bench at a time.": {
    uz: "2011 yildan beri — bir vaqtda bitta buyum.",
    ru: "С 2011 года — одно изделие за раз.",
  },
  Craftspeople: { uz: "Hunarmandlar", ru: "Мастера" },
  "Hands that shape every joint.": {
    uz: "Har bir birikmaga shakl beradigan qo‘llar.",
    ru: "Руки, которые формируют каждое соединение.",
  },
  "Average build time": { uz: "O‘rtacha tayyorlash vaqti", ru: "Среднее время изготовления" },
  "From first cut to final oil.": {
    uz: "Birinchi kesishdan yakuniy moylashgacha.",
    ru: "От первого распила до финального масла.",
  },
  "Average rating": { uz: "O‘rtacha reyting", ru: "Средний рейтинг" },
  "From hundreds of verified reviews.": {
    uz: "Yuzlab tasdiqlangan sharhlar asosida.",
    ru: "По сотням проверенных отзывов.",
  },
  "Our journey": { uz: "Yo‘limiz", ru: "Наш путь" },
  Milestones: { uz: "Muhim bosqichlar", ru: "Этапы" },
  "Two benches, one commission, a walnut table for six.": {
    uz: "Ikki dastgoh, bitta buyurtma — olti kishilik yong‘oq stol.",
    ru: "Два верстака, один заказ — ореховый стол на шесть человек.",
  },
  "Moved to a proper workshop. Hired the first apprentice.": {
    uz: "Haqiqiy ustaxonaga ko‘chdik. Birinchi shogirdni ishga oldik.",
    ru: "Переехали в настоящую мастерскую. Наняли первого ученика.",
  },
  "Began using only FSC-certified hardwoods and plant-based oils.": {
    uz: "Faqat FSC sertifikatiga ega qattiq yog‘och va o‘simlik asosidagi moylardan foydalanishni boshladik.",
    ru: "Начали использовать только древесину с сертификатом FSC и масла на растительной основе.",
  },
  "Nine makers, a full showroom, and still one piece at a time.": {
    uz: "To‘qqiz hunarmand, to‘liq showroom — va hali ham bir vaqtda bitta buyum.",
    ru: "Девять мастеров, полноценный шоурум — и по-прежнему одно изделие за раз.",
  },
  "Meet the makers": { uz: "Hunarmandlar bilan tanishing", ru: "Познакомьтесь с мастерами" },
  "The hands behind the wood": { uz: "Yog‘och ortidagi qo‘llar", ru: "Руки, создающие дерево" },
  "Master Woodworker": { uz: "Bosh yog‘och ustasi", ru: "Мастер по дереву" },
  "Lead Designer": { uz: "Bosh dizayner", ru: "Главный дизайнер" },
  "Finishing Specialist": { uz: "Qoplama bo‘yicha mutaxassis", ru: "Специалист по отделке" },
  "Upholstery Artisan": { uz: "Mebel qoplovchi usta", ru: "Мастер по обивке" },
  "Every piece, signed by the maker who built it.": {
    uz: "Har bir buyum uni yaratgan usta imzosi bilan.",
    ru: "Каждое изделие подписано мастером, который его создал.",
  },
  "Nothing leaves the workshop until it is signed. We deliver across Uzbekistan, assemble in your home, and stand behind the joinery for two full years.":
    {
      uz: "Imzo qo‘yilmaguncha hech narsa ustaxonadan chiqmaydi. O‘zbekiston bo‘ylab yetkazamiz, uyingizda yig‘amiz va birikmalar uchun ikki yil kafolat beramiz.",
      ru: "Ничто не покидает мастерскую без подписи. Доставляем по Узбекистану, собираем у вас дома и даём два года гарантии на соединения.",
    },

  // ── Dashboard ──────────────────────────────────────────────────────────
  Admin: { uz: "Admin", ru: "Админ" },
  Dashboard: { uz: "Boshqaruv paneli", ru: "Панель управления" },
  Settings: { uz: "Sozlamalar", ru: "Настройки" },
  "Admin Dashboard": { uz: "Boshqaruv paneli", ru: "Панель управления" },
  "Your store at a glance — orders, customers and messages.": {
    uz: "Do‘koningiz bir qarashda — buyurtmalar, mijozlar va xabarlar.",
    ru: "Ваш магазин с одного взгляда — заказы, клиенты и сообщения.",
  },
  Refresh: { uz: "Yangilash", ru: "Обновить" },
  "Refreshing…": { uz: "Yangilanmoqda…", ru: "Обновление…" },
  "Total users": { uz: "Jami mijozlar", ru: "Всего клиентов" },
  "Revenue (excl. cancelled)": {
    uz: "Tushum (bekor qilinganlar hisobidan tashqari)",
    ru: "Выручка (без отменённых)",
  },
  Pending: { uz: "Kutilmoqda", ru: "Ожидают" },
  "Recent orders": { uz: "So‘nggi buyurtmalar", ru: "Последние заказы" },
  "Loading…": { uz: "Yuklanmoqda…", ru: "Загрузка…" },
  Overview: { uz: "Umumiy", ru: "Обзор" },
  "Manage your admin profile — all changes are saved to the database.": {
    uz: "Admin profilini boshqaring — barcha o‘zgarishlar bazaga saqlanadi.",
    ru: "Управляйте профилем администратора — все изменения сохраняются в базе.",
  },
  "Name, login and profile photo": {
    uz: "Ism, login va profil rasmi",
    ru: "Имя, логин и фото профиля",
  },
  "Admin account": { uz: "Admin akkaunti", ru: "Аккаунт администратора" },
  "Letters, numbers, dots, dashes and underscores": {
    uz: "Harflar, raqamlar, nuqta, chiziqcha va pastki chiziq",
    ru: "Буквы, цифры, точка, дефис и подчёркивание",
  },
  "Save profile": { uz: "Profilni saqlash", ru: "Сохранить профиль" },
  "Profile updated successfully": {
    uz: "Profil muvaffaqiyatli yangilandi",
    ru: "Профиль успешно обновлён",
  },
  "Change your admin password. Saved to the database — you stay signed in.": {
    uz: "Admin parolini o‘zgartiring. Bazaga saqlanadi — tizimda qolishiniz mumkin.",
    ru: "Измените пароль администратора. Он сохраняется в базе — вы остаётесь в системе.",
  },
  "Confirm new password": { uz: "Yangi parolni tasdiqlang", ru: "Подтвердите новый пароль" },
  Confirm: { uz: "Tasdiqlang", ru: "Подтвердите" },
  "The language applies to the whole admin panel.": {
    uz: "Til butun admin panelida qo'llaniladi.",
    ru: "Язык применяется ко всей панели администратора.",
  },
  "Password changed successfully": {
    uz: "Parol muvaffaqiyatli o‘zgartirildi",
    ru: "Пароль успешно изменён",
  },
  "Failed to change password": {
    uz: "Parolni o‘zgartirishda xatolik",
    ru: "Не удалось изменить пароль",
  },
  "New passwords do not match": {
    uz: "Yangi parollar mos kelmadi",
    ru: "Новые пароли не совпадают",
  },
  "Image too large (max 2MB)": {
    uz: "Rasm juda katta (maksimum 2MB)",
    ru: "Изображение слишком большое (максимум 2 МБ)",
  },
  "Language / Til": { uz: "Til", ru: "Язык" },
  Products: { uz: "Mahsulotlar", ru: "Товары" },
  Status: { uz: "Holati", ru: "Статус" },
  Customers: { uz: "Mijozlar", ru: "Клиенты" },
  Users: { uz: "Foydalanuvchilar", ru: "Пользователи" },
  Analytics: { uz: "Analitika", ru: "Аналитика" },
  Discount: { uz: "Chegirma", ru: "Скидка" },
  "Everything in the catalogue": {
    uz: "Katalogdagi barcha mahsulotlar",
    ru: "Все товары каталога",
  },
  Product: { uz: "Mahsulot", ru: "Товар" },
  "Add product": { uz: "Mahsulot qo'shish", ru: "Добавить товар" },
  "Monthly sales": { uz: "Oylik savdo", ru: "Продажи за месяц" },
  "Orders volume per month this year": {
    uz: "Shu yil bo'yicha oylik buyurtmalar hajmi",
    ru: "Объём заказов по месяцам за год",
  },
  "Monthly target": { uz: "Oylik maqsad", ru: "Цель за месяц" },
  "Progress towards this month’s goal": {
    uz: "Shu oy maqsadiga intilish",
    ru: "Прогресс к цели этого месяца",
  },
  completed: { uz: "bajarildi", ru: "выполнено" },
  "You are on track — keep the momentum going.": {
    uz: "Yo'nalishingiz to'g'ri — davom eting.",
    ru: "Вы на верном пути — продолжайте.",
  },
  Target: { uz: "Maqsad", ru: "Цель" },
  Revenue: { uz: "Tushum", ru: "Выручка" },
  Today: { uz: "Bugungi savdo", ru: "Сегодня" },
  "Performance over time": { uz: "Vaqt bo'yicha natija", ru: "Динамика показателей" },
  "Track how sales, orders and revenue change over time": {
    uz: "Savdo, buyurtma va tushumning qanday o'zgarishini kuzating",
    ru: "Отслеживайте изменения продаж, заказов и выручки",
  },
  "Select date range": { uz: "Sanani tanlang", ru: "Выберите дату" },
  "Select year": { uz: "Yilni tanlang", ru: "Выберите год" },
  "Products sold": { uz: "Sotilgan mahsulotlar", ru: "Продано товаров" },
  "Last 3 months": { uz: "Oxirgi 3 oy", ru: "Последние 3 месяца" },
  "Last 6 months": { uz: "Oxirgi 6 oy", ru: "Последние 6 месяцев" },
  "This year": { uz: "Shu yil", ru: "Этот год" },
  "Last 12 months": { uz: "Oxirgi 12 oy", ru: "Последние 12 месяцев" },
  "Total revenue": { uz: "Jami tushum", ru: "Общая выручка" },
  "Paid orders": { uz: "To'langan buyurtmalar", ru: "Оплаченные заказы" },
  "Pending orders": { uz: "Kutilayotgan buyurtmalar", ru: "Ожидающие заказы" },
  "More options": { uz: "Qo'shimcha imkoniyatlar", ru: "Дополнительно" },
  Statistics: { uz: "Statistika", ru: "Статистика" },
  "Furniture types sold the most": {
    uz: "Eng ko'p sotilgan mebel turlari",
    ru: "Самые продаваемые типы мебели",
  },
  "No sales yet": { uz: "Hali savdo yo'q", ru: "Продаж пока нет" },
  Filter: { uz: "Filtr", ru: "Фильтр" },
  Export: { uz: "Eksport", ru: "Экспорт" },
  "Orders exported": { uz: "Buyurtmalar eksport qilindi", ru: "Заказы экспортированы" },
  "Order ID": { uz: "Buyurtma ID", ru: "ID заказа" },
  Customer: { uz: "Mijoz", ru: "Клиент" },
  Date: { uz: "Sana", ru: "Дата" },
  "All orders": { uz: "Hamma buyurtmalar", ru: "Все заказы" },
  "All time": { uz: "Barcha davr", ru: "Весь период" },
  "Last 7 days": { uz: "Oxirgi 7 kun", ru: "Последние 7 дней" },
  "Last 30 days": { uz: "Oxirgi 30 kun", ru: "Последние 30 дней" },
  "Last 90 days": { uz: "Oxirgi 90 kun", ru: "Последние 90 дней" },
  "Search by order ID, customer or phone": {
    uz: "Buyurtma ID, mijoz yoki telefon bo'yicha qidiring",
    ru: "Поиск по ID заказа, клиенту или телефону",
  },
  "Search by order ID": {
    uz: "Buyurtma ID bo'yicha qidiring",
    ru: "Поиск по ID заказа",
  },
  "Filter by status": { uz: "Holat bo'yicha filtr", ru: "Фильтр по статусу" },
  "Filter by date": { uz: "Sana bo'yicha filtr", ru: "Фильтр по дате" },
  "No orders found": { uz: "Buyurtma topilmadi", ru: "Заказы не найдены" },
  "Select all": { uz: "Hammasini tanlash", ru: "Выбрать все" },
  "Select order": { uz: "Buyurtmani tanlash", ru: "Выбрать заказ" },
  "View order": { uz: "Buyurtmani ko'rish", ru: "Открыть заказ" },
  "Delivery address": { uz: "Yetkazish manzili", ru: "Адрес доставки" },
  Invoice: { uz: "Chek", ru: "Счёт" },
  Assembly: { uz: "Yig'ish", ru: "Сборка" },
  "See all": { uz: "Hammasini ko'rish", ru: "Смотреть все" },
  "Last week’s purchases": {
    uz: "Oxirgi hafta xaridlari",
    ru: "Покупки за последнюю неделю",
  },
  "Every order placed in the past 7 days": {
    uz: "Oxirgi 7 kunda berilgan barcha buyurtmalar",
    ru: "Все заказы за последние 7 дней",
  },
  "No purchases in the last week": {
    uz: "Oxirgi haftada xarid bo'lmagan",
    ru: "Покупок за последнюю неделю нет",
  },
  "2026 — 2028": { uz: "2026 — 2028", ru: "2026 — 2028" },
  "2026": { uz: "2026", ru: "2026" },
  "2027": { uz: "2027", ru: "2027" },
  "2028": { uz: "2028", ru: "2028" },
  Sales: { uz: "Savdo", ru: "Продажи" },
  sum: { uz: "so'm", ru: "сум" },
  "No new notifications": {
    uz: "Yangi bildirishnoma yo'q",
    ru: "Новых уведомлений нет",
  },
  "Product name": { uz: "Mahsulot nomi", ru: "Название товара" },
  "Edit product": { uz: "Mahsulotni tahrirlash", ru: "Редактировать товар" },
  "Delete product": { uz: "Mahsulotni o'chirish", ru: "Удалить товар" },
  "Product updated": { uz: "Mahsulot yangilandi", ru: "Товар обновлён" },
  "Product added": { uz: "Mahsulot qo'shildi", ru: "Товар добавлен" },
  "Product deleted": { uz: "Mahsulot o'chirildi", ru: "Товар удалён" },
  "Search products": { uz: "Mahsulotlar qidirish", ru: "Поиск товаров" },
  "Name and SKU are required": {
    uz: "Nom va SKU to'ldirilishi shart",
    ru: "Название и SKU обязательны",
  },
  "Create a new product in the catalogue": {
    uz: "Katalogda yangi mahsulot yarating",
    ru: "Создайте новый товар в каталоге",
  },
  "Update the selected product": {
    uz: "Tanlangan mahsulotni yangilang",
    ru: "Обновите выбранный товар",
  },
  "Materials (comma separated)": {
    uz: "Materiallar (vergul bilan)",
    ru: "Материалы (через запятую)",
  },
  "Main image": { uz: "Asosiy rasm", ru: "Главное изображение" },
  "Colors — one per line: Name|Hex": {
    uz: "Ranglar — har qatorga bittа: Nom|Hex",
    ru: "Цвета — по одному в строке: Название|Hex",
  },
  "Finishes — one per line: Name|+price|Material|colorIndex": {
    uz: "Finish'lar — har qatorga bittа: Nom|+narx|Material|colorIndex",
    ru: "Отделки — по одной в строке: Название|+цена|Материал|colorIndex",
  },
  "Available for sale": { uz: "Sotuvda mavjud", ru: "Доступно к продаже" },
  "Width (cm)": { uz: "Kenglik (sm)", ru: "Ширина (см)" },
  Popularity: { uz: "Ommaboplik", ru: "Популярность" },
  "Save changes": { uz: "O'zgarishlarni saqlash", ru: "Сохранить изменения" },
  "Upload a new photo": {
    uz: "Yangi rasm yuklang",
    ru: "Загрузите новое фото",
  },
  "Image updated": { uz: "Rasm yangilandi", ru: "Фото обновлено" },
  "Failed to upload image": {
    uz: "Rasmni yuklab bo'lmadi",
    ru: "Не удалось загрузить фото",
  },
  "Image too large (max 4MB)": {
    uz: "Rasm juda katta (maksimum 4MB)",
    ru: "Изображение слишком большое (максимум 4 МБ)",
  },
  "Color name": { uz: "Rang nomi", ru: "Название цвета" },
  "Finish name": { uz: "Finish nomi", ru: "Название отделки" },
  "Add color": { uz: "Rang qo'shish", ru: "Добавить цвет" },
  "Add finish": { uz: "Finish qo'shish", ru: "Добавить отделку" },
  "Remove color": { uz: "Rangni olib tashlash", ru: "Удалить цвет" },
  "Types and colours": { uz: "Turlar va ranglar", ru: "Типы и цвета" },
  "Add new product": { uz: "Yangi mahsulot qo'shish", ru: "Добавить новый товар" },
  "Basic information": { uz: "Asosiy ma'lumotlar", ru: "Основная информация" },
  "Name, category and the description customers will read.": {
    uz: "Nom, toifa va mijoz o'qiydigan tavsif.",
    ru: "Название, категория и описание для покупателей.",
  },
  "e.g. Nordic walnut chair": {
    uz: "masalan, Nordik yong'oq kursi",
    ru: "например, ореховый стул Nordic",
  },
  "SKU / ID": { uz: "SKU / ID", ru: "SKU / ID" },
  "Generated automatically — cannot be edited": {
    uz: "Avtomatik yaratiladi — tahrirlab bo'lmaydi",
    ru: "Создаётся автоматически — нельзя изменить",
  },
  "Tell the story of the piece: materials, finish, comfort…": {
    uz: "Buyum haqida yozing: materiallar, qoplama, qulaylik…",
    ru: "Расскажите о предмете: материалы, отделка, комфорт…",
  },
  "Wood types and colours": { uz: "Yog'och turlari va ranglar", ru: "Породы дерева и цвета" },
  "Every wood type has its own price, its own colours and a photo for each colour.": {
    uz: "Har bir yog'och turining o'z narxi, o'z ranglari va har bir rang uchun rasmi bo'ladi.",
    ru: "У каждой породы дерева своя цена, свои цвета и фото для каждого цвета.",
  },
  "Wood type {count}": { uz: "{count}-yog'och turi", ru: "Порода дерева {count}" },
  "Add wood type": { uz: "Yog'och turi qo'shish", ru: "Добавить породу дерева" },
  "Wood type name": { uz: "Yog'och turi nomi", ru: "Название породы дерева" },
  "e.g. Walnut, Light oak": {
    uz: "masalan, Yong'oq, Ochiq eman",
    ru: "например, Орех, Светлый дуб",
  },
  "e.g. Solid walnut": { uz: "masalan, Massiv yong'oq", ru: "например, Массив ореха" },
  "Remove wood type": { uz: "Yog'och turini olib tashlash", ru: "Удалить породу дерева" },
  "Pricing and profit": { uz: "Narxlar va foyda", ru: "Цены и прибыль" },
  "Net profit per item": { uz: "Bir dona uchun sof foyda", ru: "Чистая прибыль за штуку" },
  "Colours of this wood type": {
    uz: "Bu yog'och turining ranglari",
    ru: "Цвета этой породы дерева",
  },
  "No colours yet — add the first one to this wood type.": {
    uz: "Hali rang yo'q — bu yog'och turiga birinchisini qo'shing.",
    ru: "Цветов пока нет — добавьте первый для этой породы дерева.",
  },
  "Hex code": { uz: "Hex kodi", ru: "Hex-код" },
  "The first photo is the main one. Drag & drop or pick files from your device.": {
    uz: "Birinchi rasm asosiy hisoblanadi. Sudrab tashlang yoki qurilmadan tanlang.",
    ru: "Первое фото — главное. Перетащите файлы или выберите на устройстве.",
  },
  "Drag & drop photos here, or click to browse": {
    uz: "Rasmlarni shu yerga tashlang yoki bosib tanlang",
    ru: "Перетащите фото сюда или нажмите для выбора",
  },
  "PNG, JPG or WebP · up to 4 MB each": {
    uz: "PNG, JPG yoki WebP · har biri 4 MB gacha",
    ru: "PNG, JPG или WebP · до 4 МБ каждое",
  },
  "Set as main": { uz: "Asosiy qilib belgilash", ru: "Сделать главным" },
  "Photo tips": { uz: "Rasm bo'yicha maslahatlar", ru: "Советы по фото" },
  "Show the whole piece on a clean, warm background.": {
    uz: "Buyumni toza, issiq fon ustida to'liq ko'rsating.",
    ru: "Покажите предмет целиком на чистом тёплом фоне.",
  },
  "Add one photo per colour so the customer sees the real finish.": {
    uz: "Har bir rang uchun bitta rasm qo'shing — mijoz haqiqiy qoplamani ko'rsin.",
    ru: "Добавьте по фото на каждый цвет, чтобы покупатель видел реальную отделку.",
  },
  "Landscape or square photos look best in the catalogue.": {
    uz: "Katalogda gorizontal yoki kvadrat rasmlar chiroyli ko'rinadi.",
    ru: "В каталоге лучше смотрятся горизонтальные или квадратные фото.",
  },
  "Upload colour photo": { uz: "Rang rasmini yuklash", ru: "Загрузить фото цвета" },
  "Replace photo": { uz: "Rasmni almashtirish", ru: "Заменить фото" },
  Reset: { uz: "Tozalash", ru: "Сбросить" },
  "Saving…": { uz: "Saqlanmoqda…", ru: "Сохранение…" },
  "Image must be PNG, JPG or WebP": {
    uz: "Rasm PNG, JPG yoki WebP bo'lishi kerak",
    ru: "Изображение должно быть PNG, JPG или WebP",
  },
  "Please fill in the required fields": {
    uz: "Iltimos, majburiy maydonlarni to'ldiring",
    ru: "Пожалуйста, заполните обязательные поля",
  },
  "Add at least one wood type with a name and selling price": {
    uz: "Kamida bitta yog'och turini nomi va sotuv narxi bilan qo'shing",
    ru: "Добавьте хотя бы одну породу дерева с названием и ценой продажи",
  },
  "Add at least one colour for every wood type": {
    uz: "Har bir yog'och turiga kamida bitta rang qo'shing",
    ru: "Добавьте хотя бы один цвет для каждой породы дерева",
  },
  "Add at least one product photo": {
    uz: "Kamida bitta mahsulot rasmini qo'shing",
    ru: "Добавьте хотя бы одно фото товара",
  },
  "Piece unavailable": { uz: "Mahsulot topilmadi", ru: "Товар недоступен" },
  "This product may have been removed or is no longer available.": {
    uz: "Bu mahsulot o'chirilgan yoki endi mavjud bo'lmasligi mumkin.",
    ru: "Возможно, товар удалён или больше не доступен.",
  },
  "Add at least one colour photo": {
    uz: "Kamida bitta rang rasmini qo'shing",
    ru: "Добавьте хотя бы одно фото цвета",
  },
  "The first uploaded colour photo becomes the product preview image.": {
    uz: "Birinchi yuklangan rang rasmi mahsulotning asosiy (preview) rasmi bo'ladi.",
    ru: "Первое загруженное фото цвета станет главным фото товара.",
  },
  Main: { uz: "Asosiy", ru: "Главное" },
  "Every frame type has its own price and its own set of colours and photos.": {
    uz: "Har bir karkas turi o'z narxi, ranglari va rasmlariga ega.",
    ru: "У каждого типа каркаса своя цена, свои цвета и свои фотографии.",
  },
  "Photos of this type": { uz: "Bu turning rasmlari", ru: "Фото этого типа" },
  "Colours of this type": { uz: "Bu turning ranglari", ru: "Цвета этого типа" },
  "No colours yet — add the first one below.": {
    uz: "Hali rang yo'q — pastidan birinchisini qo'shing.",
    ru: "Цветов пока нет — добавьте первый ниже.",
  },
  "Colour name": { uz: "Rang nomi", ru: "Название цвета" },
  "Add colour": { uz: "Rang qo'shish", ru: "Добавить цвет" },
  "Remove colour": { uz: "Rangni olib tashlash", ru: "Удалить цвет" },
  "Add type": { uz: "Tur qo'shish", ru: "Добавить тип" },
  "Type name": { uz: "Tur nomi", ru: "Название типа" },
  "Type {count}": { uz: "{count}-tur", ru: "Тип {count}" },
  "Type price (UZS)": { uz: "Tur narxi (UZS)", ru: "Цена типа (UZS)" },
  "Type category": { uz: "Tur toifasi", ru: "Категория типа" },
  "Type description": { uz: "Tur tavsifi", ru: "Описание типа" },
  "Back to products": { uz: "Mahsulotlarga qaytish", ru: "Назад к товарам" },
  "This page is under maintenance": {
    uz: "Bu sahifa ta'mirlashda",
    ru: "Страница на ремонте",
  },
  "The product editor is being improved. Product data is safe — please check back shortly.": {
    uz: "Mahsulot tahrirlash sahifasi takomillashtirilmoqda. Mahsulot ma'lumotlari xavfsiz — birozdan keyin qaytib keling.",
    ru: "Редактор товаров улучшается. Данные товаров в безопасности — заходите немного позже.",
  },
  "SKU is generated by the system and cannot be changed.": {
    uz: "SKU tizim tomonidan avtomatik yaratiladi va uni o'zgartirib bo'lmaydi.",
    ru: "SKU создаётся системой автоматически и не подлежит изменению.",
  },
  "Click a photo to open the type it belongs to.": {
    uz: "Rasmga bosish orqali unga tegishli turni oching.",
    ru: "Нажмите на фото, чтобы открыть соответствующий тип.",
  },
  "Select type": { uz: "Turni tanlash", ru: "Выбрать тип" },
  "General information": { uz: "Umumiy ma'lumotlar", ru: "Общая информация" },
  "Shown on the product page and in the catalogue.": {
    uz: "Mahsulot sahifasida va katalogda ko'rsatiladi.",
    ru: "Отображается на странице товара и в каталоге.",
  },
  "Types and variants": { uz: "Turlar va variantlar", ru: "Типы и варианты" },
  "Each frame type has its own price, colours and photos.": {
    uz: "Har bir karkas turining o'z narxi, ranglari va rasmlari bor.",
    ru: "У каждого типа каркаса своя цена, цвета и фотографии.",
  },
  "Add new type": { uz: "Yangi tur qo'shish", ru: "Добавить новый тип" },
  "Financial information": { uz: "Moliyaviy ma'lumotlar", ru: "Финансовая информация" },
  "Cost price (admin only)": {
    uz: "Tannarx (faqat admin ko'radi)",
    ru: "Себестоимость (только для админа)",
  },
  "Selling price (UZS)": { uz: "Sotuv narxi (UZS)", ru: "Цена продажи (UZS)" },
  "Net profit": { uz: "Sof foyda", ru: "Чистая прибыль" },
  Markup: { uz: "Ustama", ru: "Наценка" },
  "Variant description": { uz: "Variant tavsifi", ru: "Описание варианта" },
  "Colors of this type": { uz: "Bu turning ranglari", ru: "Цвета этого типа" },
  "Set as main image": { uz: "Asosiy rasm qilish", ru: "Сделать главным фото" },
  "Upload photo": { uz: "Rasm yuklash", ru: "Загрузить фото" },
  Images: { uz: "Rasmlar", ru: "Изображения" },
  "The main photo and every photo saved for this product.": {
    uz: "Asosiy rasm va mahsulotga saqlangan barcha rasmlar.",
    ru: "Главное фото и все сохранённые фото товара.",
  },
  "Change photo": { uz: "Rasmni almashtirish", ru: "Изменить фото" },
  "Product gallery": { uz: "Mahsulot galereyasi", ru: "Галерея товара" },
  "Status and pricing": { uz: "Holat va narxlar", ru: "Статус и цены" },
  "A quick summary of the selected type.": {
    uz: "Tanlangan tur bo'yicha qisqa ma'lumot.",
    ru: "Краткая сводка по выбранному типу.",
  },
  "Selected type": { uz: "Tanlangan tur", ru: "Выбранный тип" },
  "Cost price": { uz: "Tannarx", ru: "Себестоимость" },
  "Selling price": { uz: "Sotuv narxi", ru: "Цена продажи" },
  "Active and visible in the catalogue.": {
    uz: "Faol va katalogda ko'rinadi.",
    ru: "Активен и виден в каталоге.",
  },
  "Hidden from the catalogue.": {
    uz: "Katalogdan yashirilgan.",
    ru: "Скрыт из каталога.",
  },
  Active: { uz: "Faol", ru: "Активен" },
  Inactive: { uz: "Nofaol", ru: "Неактивен" },
  "Product not found": { uz: "Mahsulot topilmadi", ru: "Товар не найден" },
  "New product": { uz: "Yangi mahsulot", ru: "Новый товар" },
  "Remove type": { uz: "Turni olib tashlash", ru: "Удалить тип" },
  "Remove photo": { uz: "Rasmni olib tashlash", ru: "Удалить фото" },
  "Add photo": { uz: "Rasm qo'shish", ru: "Добавить фото" },
  "No photo": { uz: "Rasm yo'q", ru: "Без фото" },
  "Colour photo": { uz: "Rang rasmi", ru: "Фото цвета" },
  "1 review": { uz: "1 ta sharh", ru: "1 отзыв" },
  delivered: { uz: "Yetkazilgan", ru: "Доставлен" },
  "Edit product?": { uz: "Mahsulotni tahrirlash?", ru: "Редактировать товар?" },
  "The editing window will open with the current product data.": {
    uz: "Tahrirlash oynasi mahsulotning joriy ma'lumotlari bilan ochiladi.",
    ru: "Окно редактирования откроется с текущими данными товара.",
  },
  "this product will be removed from the catalogue.": {
    uz: "bu mahsulot katalogdan olib tashlanadi.",
    ru: "этот товар будет удалён из каталога.",
  },
  "Remove finish": { uz: "Finishni olib tashlash", ru: "Удалить отделку" },
  "Failed to load products": {
    uz: "Mahsulotlarni yuklab bo'lmadi",
    ru: "Не удалось загрузить товары",
  },
  "Failed to save product": {
    uz: "Mahsulotni saqlab bo'lmadi",
    ru: "Не удалось сохранить товар",
  },
  "Failed to delete product": {
    uz: "Mahsulotni o'chirib bo'lmadi",
    ru: "Не удалось удалить товар",
  },
  "Delete product?": { uz: "Mahsulot o'chirilsinmi?", ru: "Удалить товар?" },
  Stock: { uz: "Qoldiq", ru: "Остаток" },
  Rating: { uz: "Reyting", ru: "Рейтинг" },
  "Paid revenue": { uz: "Yig'ilgan tushum", ru: "Оплаченная выручка" },
  "Average order": { uz: "O'rtacha buyurtma", ru: "Средний заказ" },
  Delivered: { uz: "Yetkazildi", ru: "Доставлено" },
  Cancelled: { uz: "Bekor qilindi", ru: "Отменено" },
  "Orders by status": { uz: "Buyurtmalar holati bo'yicha", ru: "Заказы по статусам" },
  "Discount codes": { uz: "Chegirma kodlari", ru: "Промокоды" },
  "Discount codes will appear here. None are configured yet.": {
    uz: "Chegirma kodlari shu yerda ko'rinadi. Hozircha hech qanday kod sozlanmagan.",
    ru: "Промокоды будут отображаться здесь. Пока ни одного не настроено.",
  },
  "Delete order": { uz: "Buyurtmani o‘chirish", ru: "Удалить заказ" },
  "Order deleted": { uz: "Buyurtma o‘chirildi", ru: "Заказ удалён" },
  "Failed to delete order": {
    uz: "Buyurtmani o‘chirishda xatolik",
    ru: "Не удалось удалить заказ",
  },
  "Failed to load user": {
    uz: "Foydalanuvchini yuklab bo‘lmadi",
    ru: "Не удалось загрузить клиента",
  },
  "Reply sent": { uz: "Javob yuborildi", ru: "Ответ отправлен" },
  "Failed to send reply": {
    uz: "Javobni yuborishda xatolik",
    ru: "Не удалось отправить ответ",
  },
  "Failed to update status": {
    uz: "Holatni yangilashda xatolik",
    ru: "Не удалось обновить статус",
  },
  "No users yet": { uz: "Hozircha mijozlar yo‘q", ru: "Клиентов пока нет" },
  "No messages yet": { uz: "Hozircha xabarlar yo‘q", ru: "Сообщений пока нет" },
  "No addresses saved": {
    uz: "Manzil saqlanmagan",
    ru: "Адреса не сохранены",
  },
  User: { uz: "Mijoz", ru: "Клиент" },
  Joined: { uz: "Qo‘shilgan", ru: "Регистрация" },
  Guest: { uz: "Mehmon", ru: "Гость" },
  Standard: { uz: "Standart", ru: "Стандарт" },
  Close: { uz: "Yopish", ru: "Закрыть" },
  "Order location": { uz: "Buyurtma joylashuvi", ru: "Расположение заказа" },
  "Deselect order": { uz: "Tanlovni olib tashlash", ru: "Снять выделение" },
  "Change the order status": {
    uz: "Buyurtma holatini o'zgartiring",
    ru: "Изменить статус заказа",
  },
  "No coordinates": { uz: "Koordinata yo'q", ru: "Координат нет" },
  Support: { uz: "Qo'llab-quvvatlash", ru: "Поддержка" },
  "Profile picture": { uz: "Profil rasmi", ru: "Фото профиля" },
  "Your photo is shown next to your orders and messages.": {
    uz: "Rasmingiz buyurtmalar va xabarlar yonida ko'rinadi.",
    ru: "Ваше фото отображается рядом с заказами и сообщениями.",
  },
  "Personal details": { uz: "Shaxsiy ma'lumotlar", ru: "Личные данные" },
  "Your name, contact information and public description.": {
    uz: "Ismingiz, aloqa ma'lumotlari va ommaviy tavsif.",
    ru: "Ваше имя, контактные данные и публичное описание.",
  },
  "Phone number": { uz: "Telefon raqami", ru: "Номер телефона" },
  Bio: { uz: "Lavozim", ru: "О себе" },
  "Tell us a little about yourself": {
    uz: "O'zingiz haqingida ozgina ma'lumot bering",
    ru: "Расскажите немного о себе",
  },
  "Social links": { uz: "Ijtimoiy tarmoqlar", ru: "Социальные сети" },
  "Where customers can find you online.": {
    uz: "Mijozlaringiz sizni onlayn topishi mumkin bo'lgan joylar.",
    ru: "Где клиенты могут найти вас в интернете.",
  },
  Role: { uz: "Rol", ru: "Роль" },
  Tip: { uz: "Maslahat", ru: "Совет" },
  "A complete profile makes it easier for customers to reach you when something goes wrong with an order.":
    {
      uz: "To'liq profil mijozlarga buyurtmada muammo bo'lganda sizga murojaat qilishni osonlashtiradi.",
      ru: "Полный профиль помогает клиентам быстрее связаться с вами, если с заказом что-то пошло не так.",
    },
  Security: { uz: "Xavfsizlik", ru: "Безопасность" },
  "Extra protection on top of your password.": {
    uz: "Paroldan tashqari qo'shimcha himoya.",
    ru: "Дополнительная защита поверх пароля.",
  },
  "Two-factor authentication (2FA)": {
    uz: "Ikki bosqichli autentifikatsiya (2FA)",
    ru: "Двухфакторная аутентификация (2FA)",
  },
  "Ask for a one-time code from your phone when signing in.": {
    uz: "Tizimga kirganda telefoningizdan bir martalik so'rov kodini so'raydi.",
    ru: "При входе запрашивается одноразовый код с телефона.",
  },
  "Two-factor authentication enabled": {
    uz: "Ikki bosqichli autentifikatsiya yoqildi",
    ru: "Двухфакторная аутентификация включена",
  },
  "Two-factor authentication disabled": {
    uz: "Ikki bosqichli autentifikatsiya o'chirildi",
    ru: "Двухфакторная аутентификация отключена",
  },
  "Danger zone": { uz: "Xavfli zona", ru: "Опасная зона" },
  "These actions affect your whole account.": {
    uz: "Bu amallar butun hisobga taalluqli.",
    ru: "Эти действия затрагивают весь аккаунт.",
  },
  "Log out of all devices": {
    uz: "Barcha qurilmalardan chiqish",
    ru: "Выйти со всех устройств",
  },
  "Sign out everywhere except this browser.": {
    uz: "Bu brauzerdan tashqari barcha joylardan chiqing.",
    ru: "Выйти отовсюду, кроме этого браузера.",
  },
  "Log out all devices": {
    uz: "Barcha qurilmalardan chiqish",
    ru: "Выйти со всех устройств",
  },
  "Log out of all devices?": {
    uz: "Barcha qurilmalardan chiqilsinmi?",
    ru: "Выйти со всех устройств?",
  },
  "Every signed-in device will be signed out. You will stay signed in on this one.": {
    uz: "Kirgan barcha qurilmalar chiqariladi. Bu qurilmada kiringan bo'lasiz.",
    ru: "Все устройства будут отключены. На этом устройстве вы останетесь в системе.",
  },
  "Delete account": { uz: "Hisobni o'chirish", ru: "Удалить аккаунт" },
  "Permanently remove your account and all its data.": {
    uz: "Hisobingiz va undagi barcha ma'lumotlarni butunlay o'chiring.",
    ru: "Навсегда удалите аккаунт и все его данные.",
  },
  "Delete account?": { uz: "Hisob o'chirilsinmi?", ru: "Удалить аккаунт?" },
  "This removes your account and cannot be undone.": {
    uz: "Bu hisobingizni o'chiradi va uni qaytarib bo'lmaydi.",
    ru: "Аккаунт будет удалён безвозвратно.",
  },
  "Signed in as": { uz: "Kirgan foydalanuvchi", ru: "Вы вошли как" },
  "Interface language": { uz: "Interfeys tili", ru: "Язык интерфейса" },
  "Switch language": { uz: "Tilni almashtirish", ru: "Сменить язык" },
  "Show passwords": { uz: "Parollarni ko'rsatish", ru: "Показать пароли" },
  "Hide passwords": { uz: "Parollarni yashirish", ru: "Скрыть пароли" },
  "Frequently asked questions": {
    uz: "Ko'p beriladigan savollar",
    ru: "Часто задаваемые вопросы",
  },
  "Quick answers about working with the admin panel.": {
    uz: "Boshqaruv paneli bilan ishlash bo'yicha tez javoblar.",
    ru: "Краткие ответы о работе с панелью администратора.",
  },
  "Contact support": { uz: "Texnik yordamga murojaat", ru: "Обратиться в поддержку" },
  "Describe the problem and we will get back to you.": {
    uz: "Muammoni tasvirlab bering, biz sizga murojaat qilamiz.",
    ru: "Опишите проблему, и мы свяжемся с вами.",
  },
  Subject: { uz: "Mavzu", ru: "Тема" },
  "What is the problem about?": {
    uz: "Muammo nimaga haqida?",
    ru: "В чём проблема?",
  },
  "Describe the problem in detail": {
    uz: "Muammoni batafsil tasvirlang",
    ru: "Опишите проблему подробно",
  },
  "Your message has been sent": {
    uz: "Xabaringiz yuborildi",
    ru: "Ваше сообщение отправлено",
  },
  "Please fill in the subject and the message": {
    uz: "Mavzu va xabar matnini to'ldiring",
    ru: "Заполните тему и сообщение",
  },
  "Or reach us directly": {
    uz: "Yoki bizga to'g'ridan-to'g'ri murojaat qiling",
    ru: "Или свяжитесь с нами напрямую",
  },
  "How do I add a new product?": {
    uz: "Yangi mahsulot qanday qo'shiladi?",
    ru: "Как добавить новый товар?",
  },
  "Open “Add product” in the left menu, fill in the name, SKU, price and pick a photo — the product appears in the catalogue right away.":
    {
      uz: "Chap menyudagi “Mahsulot qo'shish” bo'limini oching, nom, SKU, narxni to'ldiring va rasm tanlang — mahsulot darhol katalogda paydo bo'ladi.",
      ru: "Откройте «Добавить товар» в левом меню, заполните название, SKU, цену и выберите фото — товар сразу появится в каталоге.",
    },
  "How do I change an order status?": {
    uz: "Buyurtma holatini qanday o'zgartiraman?",
    ru: "Как изменить статус заказа?",
  },
  "Open the Orders section, click a card and choose a new status at the bottom of the window. The customer sees the change immediately.":
    {
      uz: "Buyurtmalar bo'limini oching, kartochkani bosing va oynaning pastidan yangi holatni tanlang. Mijoz o'zgarishni darhol ko'radi.",
      ru: "Откройте раздел «Заказы», нажмите на карточку и выберите новый статус внизу окна. Клиент сразу увидит изменение.",
    },
  "Where can I see the money?": {
    uz: "Pulni qayerda ko'raman?",
    ru: "Где посмотреть выручку?",
  },
  "The Overview page shows revenue, paid orders and the monthly target. Use the Statistics chart to compare months.":
    {
      uz: "Umumiy sahifada tushum, to'langan buyurtmalar va oylik maqsad ko'rsatiladi. Oylarni solishtirish uchun Statistika grafigidan foydalaning.",
      ru: "На странице «Обзор» показаны выручка, оплаченные заказы и цель за месяц. Для сравнения месяцев используйте график «Статистика».",
    },
  "How do I export the orders?": {
    uz: "Buyurtmalarni qanday eksport qilaman?",
    ru: "Как экспортировать заказы?",
  },
  "In the Orders section press Export — a CSV file with every filtered order is downloaded to your computer.":
    {
      uz: "Buyurtmalar bo'limida Eksport tugmasini bosing — filtrlangan barcha buyurtmalar CSV fayl ko'rinishida kompyuteringizga yuklanadi.",
      ru: "В разделе «Заказы» нажмите «Экспорт» — CSV-файл со всеми отфильтрованными заказами скачается на компьютер.",
    },
  "The map shows the wrong marker": {
    uz: "Xaritada noto'g'ri marker ko'rsatilyapti",
    ru: "На карте неверный маркер",
  },
  "The marker uses the coordinates the customer pinned while placing the order. Ask them to re-check the pin on the checkout map.":
    {
      uz: "Marker buyurtmani berish paytida mijoz belgilagan koordinatalarni ishlatadi. Uni checkout xaritasidagi belgini tekshirishini so'rang.",
      ru: "Маркер использует координаты, отмеченные клиентом при оформлении заказа. Попросите его проверить отметку на карте при оформлении.",
    },
  "How do I invite another admin?": {
    uz: "Boshqa adminni qanday taklif qilaman?",
    ru: "Как пригласить другого администратора?",
  },
  "Ask the technical team to create an account with the admin role — then share the login through the Account settings page.":
    {
      uz: "Texnik jamoadan admin roli bilan hisob yaratishni so'rang — keyin login ma'lumotini Hisob sozlamalari sahifasi orqali ulashing.",
      ru: "Попросите техническую команду создать аккаунт с ролью администратора — затем передайте логин через страницу настроек аккаунта.",
    },
  "Close map": { uz: "Xaritani yopish", ru: "Закрыть карту" },
  "Name:": { uz: "Ism:", ru: "Имя:" },
  "Phone:": { uz: "Telefon:", ru: "Телефон:" },
  "Sent:": { uz: "Yuborilgan:", ru: "Отправлено:" },
  "My Orders": { uz: "Buyurtmalarim", ru: "Мои заказы" },
  Addresses: { uz: "Manzillar", ru: "Адреса" },
  Messages: { uz: "Xabarlar", ru: "Сообщения" },
  Profile: { uz: "Profil", ru: "Профиль" },
  "No orders yet": { uz: "Hozircha buyurtma yo‘q", ru: "Заказов пока нет" },
  "Start shopping": { uz: "Xaridni boshlash", ru: "Начать покупки" },
  "Order #{id}": { uz: "Buyurtma #{id}", ru: "Заказ #{id}" },
  "Paid:": { uz: "To‘langan:", ru: "Оплачено:" },
  "Cancel order": { uz: "Buyurtmani bekor qilish", ru: "Отменить заказ" },
  "Cancel order?": { uz: "Buyurtma bekor qilinsinmi?", ru: "Отменить заказ?" },
  "Are you sure you want to cancel this order? This cannot be undone.": {
    uz: "Bu buyurtmani bekor qilishga ishonchingiz komilmi? Buni qaytarib bo‘lmaydi.",
    ru: "Вы уверены, что хотите отменить этот заказ? Это действие нельзя отменить.",
  },
  "Order cancelled": { uz: "Buyurtma bekor qilindi", ru: "Заказ отменён" },
  "Failed to cancel order": {
    uz: "Buyurtmani bekor qilib bo‘lmadi",
    ru: "Не удалось отменить заказ",
  },
  "No address saved yet": { uz: "Hozircha manzil saqlanmagan", ru: "Адрес пока не сохранён" },
  DEFAULT: { uz: "ASOSIY", ru: "ОСНОВНОЙ" },
  Edit: { uz: "Tahrirlash", ru: "Изменить" },
  Delete: { uz: "O‘chirish", ru: "Удалить" },
  "Edit Address": { uz: "Manzilni tahrirlash", ru: "Изменить адрес" },
  "Add Address": { uz: "Manzil qo‘shish", ru: "Добавить адрес" },
  Label: { uz: "Nomi", ru: "Название" },
  Work: { uz: "Ish", ru: "Работа" },
  Other: { uz: "Boshqa", ru: "Другое" },
  "Home address": { uz: "Uy manzili", ru: "Домашний адрес" },
  "Work address": { uz: "Ish manzili", ru: "Рабочий адрес" },
  "Other address": { uz: "Boshqa manzil", ru: "Другой адрес" },
  "Full Name": { uz: "To‘liq ism", ru: "Полное имя" },
  "Set as default": { uz: "Asosiy qilib belgilash", ru: "Сделать основным" },
  Cancel: { uz: "Bekor qilish", ru: "Отмена" },
  Save: { uz: "Saqlash", ru: "Сохранить" },
  "Delete message": { uz: "Xabarni o‘chirish", ru: "Удалить сообщение" },
  "Delete this message?": {
    uz: "Shu xabarni o‘chirmoqchimisiz?",
    ru: "Удалить это сообщение?",
  },
  "Message cannot be empty": {
    uz: "Xabar bo‘sh bo‘lishi mumkin emas",
    ru: "Сообщение не может быть пустым",
  },
  "Saving...": { uz: "Saqlanmoqda…", ru: "Сохраняем…" },
  "Updating...": { uz: "Yangilanmoqda…", ru: "Обновляем…" },
  "Update Address": { uz: "Manzilni yangilash", ru: "Обновить адрес" },
  "Save Address": { uz: "Manzilni saqlash", ru: "Сохранить адрес" },
  "Full name": { uz: "To‘liq ism", ru: "Полное имя" },
  "Save Name": { uz: "Ismni saqlash", ru: "Сохранить имя" },
  "Change password": { uz: "Parolni o‘zgartirish", ru: "Изменить пароль" },
  "Current password": { uz: "Joriy parol", ru: "Текущий пароль" },
  "New password": { uz: "Yangi parol", ru: "Новый пароль" },
  "Update Password": { uz: "Parolni yangilash", ru: "Обновить пароль" },
  "This permanently removes your account, orders, addresses and chat history. This action cannot be undone.":
    {
      uz: "Bu hisobingizni, buyurtmalaringizni, manzillaringizni va yozishmalar tarixini butunlay o‘chiradi. Buni qaytarib bo‘lmaydi.",
      ru: "Это навсегда удалит аккаунт, заказы, адреса и историю переписки. Действие нельзя отменить.",
    },
  "Enter your password to confirm": {
    uz: "Tasdiqlash uchun parolingizni kiriting",
    ru: "Введите пароль для подтверждения",
  },
  "Delete my account": { uz: "Hisobimni o‘chirish", ru: "Удалить мой аккаунт" },
  "Deleting...": { uz: "O‘chirilmoqda…", ru: "Удаляем…" },
  "No notifications yet": { uz: "Hozircha bildirishnoma yo‘q", ru: "Уведомлений пока нет" },
  "Replies from Lumina will appear here": {
    uz: "Lumina javoblari shu yerda ko‘rinadi",
    ru: "Ответы Lumina будут появляться здесь",
  },
  "Delete notification": { uz: "Bildirishnomani o‘chirish", ru: "Удалить уведомление" },
  "Name updated": { uz: "Ism yangilandi", ru: "Имя обновлено" },
  "Password updated": { uz: "Parol yangilandi", ru: "Пароль обновлён" },
  "Account deleted": { uz: "Hisob o‘chirildi", ru: "Аккаунт удалён" },
  "Failed to save": { uz: "Saqlab bo‘lmadi", ru: "Не удалось сохранить" },
  "Failed to update name": { uz: "Ismni yangilab bo‘lmadi", ru: "Не удалось обновить имя" },
  "Failed to update password": {
    uz: "Parolni yangilab bo‘lmadi",
    ru: "Не удалось обновить пароль",
  },
  "Failed to delete account": { uz: "Hisobni o‘chirib bo‘lmadi", ru: "Не удалось удалить аккаунт" },
  "Are you sure you want to permanently delete your account? Your orders, addresses and chat history will be removed. This cannot be undone.":
    {
      uz: "Hisobingizni butunlay o‘chirishga ishonchingiz komilmi? Buyurtmalar, manzillar va yozishmalar tarixi o‘chiriladi. Buni qaytarib bo‘lmaydi.",
      ru: "Вы уверены, что хотите навсегда удалить аккаунт? Заказы, адреса и история переписки будут удалены. Это нельзя отменить.",
    },
  "Order status": { uz: "Buyurtma holati", ru: "Статус заказа" },
  pending: { uz: "Kutilmoqda", ru: "Ожидает" },
  confirmed: { uz: "Tasdiqlangan", ru: "Подтверждён" },
  shipped: { uz: "Yo‘lda", ru: "Отправлен" },
  cancelled: { uz: "Bekor qilingan", ru: "Отменён" },
  assembly: { uz: "yig‘ish", ru: "сборка" },

  // ── Account drawer / settings ──────────────────────────────────────────
  "Open account menu": { uz: "Hisob menyusini ochish", ru: "Открыть меню аккаунта" },
  "Close account menu": { uz: "Hisob menyusini yopish", ru: "Закрыть меню аккаунта" },
  "Lumina member": { uz: "Lumina a’zosi", ru: "Участник Lumina" },
  Orders: { uz: "Buyurtmalar", ru: "Заказы" },
  "Wishlist / Wishes": { uz: "Sevimlilar / Istaklar", ru: "Избранное / Желания" },
  Unread: { uz: "O‘qilmagan", ru: "Непрочитанные" },
  "Quick links": { uz: "Tezkor bo‘limlar", ru: "Быстрый доступ" },
  "Manage the store": { uz: "Do‘konni boshqarish", ru: "Управление магазином" },
  "Settings & Profile": { uz: "Sozlamalar va Profil", ru: "Настройки и профиль" },
  "Order history and delivery": {
    uz: "Buyurtmalar tarixi va yetkazib berish",
    ru: "История заказов и доставка",
  },
  "Pieces you have saved": { uz: "Saqlangan buyumlaringiz", ru: "Сохранённые товары" },
  "Order updates and messages": {
    uz: "Buyurtma yangiliklari va xabarlar",
    ru: "Обновления по заказам и сообщения",
  },
  "Profile, addresses and language": {
    uz: "Profil, manzillar va til",
    ru: "Профиль, адреса и язык",
  },
  "We are here to help": { uz: "Biz yordam berishga tayyormiz", ru: "Мы готовы помочь" },
  "Your account, all in one place": {
    uz: "Hisobingiz — bitta joyda",
    ru: "Ваш аккаунт — в одном месте",
  },
  "Sign in to view your orders, wishlist and notifications.": {
    uz: "Buyurtmalar, sevimlilar va bildirishnomalarni ko‘rish uchun tizimga kiring.",
    ru: "Войдите, чтобы видеть заказы, избранное и уведомления.",
  },
  "Save your wishlist, follow orders and manage your details.": {
    uz: "Sevimlilarni saqlang, buyurtmalarni kuzatib boring va ma’lumotlaringizni boshqaring.",
    ru: "Сохраняйте избранное, следите за заказами и управляйте данными.",
  },
  "Welcome back, {name}": { uz: "Xush kelibsiz, {name}", ru: "С возвращением, {name}" },
  "Manage your orders, wishlist and preferences in one place.": {
    uz: "Buyurtmalar, sevimlilar va sozlamalarni bir joyda boshqaring.",
    ru: "Управляйте заказами, избранным и настройками в одном месте.",
  },
  "Order history and delivery status": {
    uz: "Buyurtmalar tarixi va yetkazib berish holati",
    ru: "История заказов и статус доставки",
  },
  "Your order history will appear here.": {
    uz: "Buyurtmalar tarixi shu yerda ko‘rinadi.",
    ru: "История заказов появится здесь.",
  },
  "{count} orders": { uz: "{count} ta buyurtma", ru: "{count} заказов" },
  "{count} active": { uz: "{count} ta faol", ru: "{count} активных" },
  "{count} items": { uz: "{count} ta buyum", ru: "{count} товаров" },
  "Mark all as read": {
    uz: "Barchasini o‘qilgan qilish",
    ru: "Отметить всё прочитанным",
  },
  "Mark as read": { uz: "O‘qilgan deb belgilash", ru: "Отметить прочитанным" },
  Read: { uz: "O‘qilgan", ru: "Прочитано" },
  "Order updates and replies from Lumina will appear here.": {
    uz: "Buyurtma yangiliklari va Lumina javoblari shu yerda ko‘rinadi.",
    ru: "Обновления по заказам и ответы Lumina появятся здесь.",
  },
  "Manage your profile, addresses and store preferences.": {
    uz: "Profilingiz, manzillaringiz va sayt sozlamalarini boshqaring.",
    ru: "Управляйте профилем, адресами и настройками магазина.",
  },
  "Profile details": { uz: "Profil ma’lumotlari", ru: "Данные профиля" },
  "Update the name shown on your orders and account.": {
    uz: "Buyurtmalar va hisobingizda ko‘rinadigan ismni yangilang.",
    ru: "Обновите имя, отображаемое в заказах и аккаунте.",
  },
  "Email address": { uz: "Email manzil", ru: "Адрес email" },
  "Email cannot be changed.": {
    uz: "Emailni o‘zgartirib bo‘lmaydi.",
    ru: "Email нельзя изменить.",
  },
  "Address book": { uz: "Manzillar kitobi", ru: "Адресная книга" },
  "Add or update delivery addresses used at checkout.": {
    uz: "To‘lovda ishlatiladigan yetkazib berish manzillarini qo‘shing yoki yangilang.",
    ru: "Добавляйте или обновляйте адреса доставки для оформления заказа.",
  },
  "Add your first delivery address below.": {
    uz: "Birinchi yetkazib berish manzilingizni quyida qo‘shing.",
    ru: "Добавьте первый адрес доставки ниже.",
  },
  Default: { uz: "Asosiy", ru: "Основной" },
  "Add new address": { uz: "Yangi manzil qo‘shish", ru: "Добавить новый адрес" },
  "Address saved": { uz: "Manzil saqlandi", ru: "Адрес сохранён" },
  "Address deleted": { uz: "Manzil o‘chirildi", ru: "Адрес удалён" },
  "Delete address?": { uz: "Manzil o‘chirilsinmi?", ru: "Удалить адрес?" },
  "Are you sure you want to delete this address?": {
    uz: "Bu manzilni o‘chirishga ishonchingiz komilmi?",
    ru: "Вы уверены, что хотите удалить этот адрес?",
  },
  "Failed to delete address": {
    uz: "Manzilni o‘chirib bo‘lmadi",
    ru: "Не удалось удалить адрес",
  },
  "Language & region": { uz: "Til va hudud", ru: "Язык и регион" },
  "Choose the language you want to browse Lumina in.": {
    uz: "Lumina’ni qaysi tilda ko‘rishni xohlasangiz, tanlang.",
    ru: "Выберите язык, на котором хотите просматривать Lumina.",
  },
  "Changes apply immediately across the store.": {
    uz: "O‘zgarishlar do‘kon bo‘ylab darhol qo‘llaniladi.",
    ru: "Изменения сразу применяются во всём магазине.",
  },
  "Language updated": { uz: "Til yangilandi", ru: "Язык обновлён" },
  "Change your password to keep your account safe.": {
    uz: "Hisobingiz xavfsizligi uchun parolni o‘zgartiring.",
    ru: "Смените пароль, чтобы защитить аккаунт.",
  },

  // ── Errors / empty states ──────────────────────────────────────────────
  "Page not found": { uz: "Sahifa topilmadi", ru: "Страница не найдена" },
  "The page you're looking for doesn't exist or has been moved.": {
    uz: "Siz qidirayotgan sahifa mavjud emas yoki boshqa joyga ko‘chirilgan.",
    ru: "Страница, которую вы ищете, не существует или была перемещена.",
  },
  "Go home": { uz: "Bosh sahifaga qaytish", ru: "На главную" },
  "This page didn't load": { uz: "Sahifa yuklanmadi", ru: "Страница не загрузилась" },
  "Something went wrong on our end. You can try refreshing or head back home.": {
    uz: "Bizning tomonda xatolik yuz berdi. Sahifani yangilang yoki bosh sahifaga qayting.",
    ru: "На нашей стороне произошла ошибка. Обновите страницу или вернитесь на главную.",
  },
  "Try again": { uz: "Qayta urinish", ru: "Попробовать снова" },

  // ── Phone input ────────────────────────────────────────────────────────
  Phone: { uz: "Telefon", ru: "Телефон" },
  "Enter a valid Uzbekistan number (e.g. +998 90 123 45 67)": {
    uz: "To‘g‘ri O‘zbekiston raqamini kiriting (masalan +998 90 123 45 67)",
    ru: "Введите правильный номер Узбекистана (например +998 90 123 45 67)",
  },
  "Enter the full number": { uz: "Raqamni to‘liq kiriting", ru: "Введите номер полностью" },

  // ── Product descriptions ───────────────────────────────────────────────
  "Hand-shaped solid walnut frame cradling a deep bouclé seat. Sculpted over 40 hours by our workshop in three passes of hand-sanding and oiling.":
    {
      uz: "Qo‘lda shakllantirilgan qattiq yong‘oq karkas va chuqur bukle o‘rindiq. Ustaxonamizda 40 soatdan ortiq vaqt davomida uch bosqichda qo‘lda silliqlanib, moylangan.",
      ru: "Каркас из массива ореха ручной формовки с глубоким сиденьем из букле. Создавался в мастерской более 40 часов в три этапа ручной шлифовки и покрытия маслом.",
    },
  "A low, generous three-seater in soft bouclé, raised on tapered hardwood legs for a light, breathable silhouette.":
    {
      uz: "Yumshoq bukledan keng, past uch o‘rinli divan; yengil va havodor siluet uchun ingichka qattiq yog‘och oyoqlarda.",
      ru: "Низкий просторный трёхместный диван из мягкого букле на сужающихся ножках из массива — лёгкий и воздушный силуэт.",
    },
  "An oval table cut from a single oak slab, finished with plant-based oil that deepens with every shared meal.":
    {
      uz: "Bitta eman taxtasidan kesilgan oval stol, har bir birgalikdagi ovqat bilan chuqurlashadigan o‘simlik moyi bilan qoplangan.",
      ru: "Овальный стол из цельного дубового слэба, покрытый маслом на растительной основе, которое становится глубже с каждым совместным ужином.",
    },
  "Fluted slat doors on soft-close runners, with adjustable interior shelving for tableware and linens.":
    {
      uz: "Yumshoq yopiluvchi mexanizmlarda panjarali eshiklar, idish-tovoq va matolar uchun sozlanadigan ichki javonlar.",
      ru: "Реечные дверцы на доводчиках и регулируемые полки внутри для посуды и текстиля.",
    },
  "A low walnut platform with an upholstered linen headboard, engineered to sit silently for decades.":
    {
      uz: "Past yong‘oq platforma va zig‘ir bilan qoplangan bosh tomoni — o‘nlab yillar davomida jim xizmat qilish uchun.",
      ru: "Низкая ореховая платформа с изголовьем, обитым льном, рассчитанная на десятилетия тихой службы.",
    },
  "Full-grain saddle leather over a steam-bent oak frame, on a five-star swivel base with felt-lined casters.":
    {
      uz: "Bug‘da egilgan eman karkas ustidagi to‘liq donali saddle charm, kigiz qoplangan g‘ildirakli besh nurli aylanadigan asosda.",
      ru: "Кожа полного дубления на гнутом паром дубовом каркасе, на пятилучном поворотном основании с колесиками с войлочной отделкой.",
    },
  "A lipped walnut tray top on a tripod base — small enough for city apartments, solid enough to inherit.":
    {
      uz: "Uch oyoqli asosdagi qirrali yong‘oq stolcha — shahar kvartirasi uchun kichik, avloddan-avlodga o‘tadigan darajada mustahkam.",
      ru: "Столешница-поднос из ореха с бортиком на трёхногом основании — достаточно компактная для городской квартиры и достаточно прочная, чтобы передать по наследству.",
    },
  "A slim writing desk with a hidden cable channel and one full-width drawer in dovetailed oak.": {
    uz: "Yashirin kabel kanali va to‘liq kenglikdagi bitta tortmasi bo‘lgan ingichka yozuv stoli, eman detallari qaldiroq birikmada.",
    ru: "Тонкий письменный стол со скрытым кабельным каналом и одним выдвижным ящиком во всю ширину из дуба с соединением «ласточкин хвост».",
  },

  // ── Product long descriptions ───────────────────────────────────────────
  "The frame is carved and sanded by hand, then joined with a single wedged mortise so the whole chair moves as one piece. The seat is built on a kiln-dried beech core and finished in dense bouclé or velvet that keeps its shape through years of daily use.":
    {
      uz: "Karkas qo‘lda o‘yilib, silliqlanadi va bitta qo‘niq mortizasi bilan biriktiriladi — shuning uchun butun kurs bitta butun bo‘lakdek ishlaydi. O‘rinq quruq qovurilgan shumqay asosi ustiga quriladi va zich bukle yoki velvet bilan beriladi: u kunlik foydalanishdan keyin ham shaklini saqlaydi.",
      ru: "Каркас вырезан и отшлифован вручную, а затем соединён одним клиновым соединением — поэтому весь стул работает как единое целое. Сиденье построено на высушенной ясенной основе и завершено плотным букле или бархатом, который годами сохраняет форму.",
    },
  "Its three seats are suspended on a solid hardwood frame, which keeps the profile light while the deep cushions stay soft for hours. The bouclé is woven in small batches and brushed twice, and the tapered legs lift the body clear of the floor.":
    {
      uz: "Uch o‘rinlik qattiq yog‘och karkasga osilgan: bu profil yengil bo‘lishini ta’minlaydi, chuqur yostiqchalar esa soatlar davomida yumshiq qoladi. Bukle kichik partiyalarda to‘qilgan va ikki marta yalang‘ochlangan, ingichka oyoqlar esa korpusni pol yuzasidan ko‘taradi.",
      ru: "Три сиденья подвешены на цельном каркасе из твёрдых пород дерева: профиль остаётся лёгким, а глубокие подушки — мягкими на долгие часы. Букле ткут небольшими партиями и дважды расчёсывают, а сужающиеся ножки поднимают корпус над полом.",
    },
  "The top is cut from a single oak slab, so the grain flows across the whole table without a single joint. The trestle base is joined with exposed pegs and wedges — the same way a cabinetmaker would build it a century ago.":
    {
      uz: "Ustak bitta eman taxtasidan kesilgan, shuning uchun donalari hech qanday chiziq uzilmasdan butun stol bo‘ylab oqadi. Taya asos ochiq ko‘rinadigan taypech va kaldirg‘ichlar bilan biriktirilgan — bir asr oldin durad bunda shunday qilgan.",
      ru: "Столешница вырезана из цельной дубовой слэб, поэтому текстура течёт по всему столу без единого стыка. Треножное основание соединено открытыми нагелями и клиньями — так же, как столяр построил бы его век назад.",
    },
  "Fluted slat doors glide open on soft-close runners, hiding adjustable shelving for tableware, glassware and folded linens. Everything is finished in hardwax oil, which can be refreshed at home without stripping the surface.":
    {
      uz: "Panjarali eshiklar yumshoq yopiluvchi mexanizmlarda sekin ochiladi va ichida idish-tovoq, shisha idish va yopilgan matolar uchun sozlanadigan javonlar bor. Hammasi qattiq yog‘och moyi bilan qoplangan — uni uyda yuzasini buzmay turib yangilash mumkin.",
      ru: "Реечные дверцы плавно открываются на доводчиках, за ними — регулируемые полки для посуды, стекла и сложенного текстиля. Всё покрыто твёрдым воском: покрытие можно обновить дома, не снимая старого.",
    },
  "The headboard is upholstered in linen that softens with every wash, and the slatted base supports the mattress without any squeak or sag. Solid timber, mortise-and-tenon joinery and linen webbing are chosen to age quietly rather than loudly.":
    {
      uz: "Bosh tomoni zig‘ir bilan qoplangan — u har bir yuvishda yumshaydi; reja asos matrasni izchil chiyqirmasdan va cho‘kmasdan ushlab turadi. Qattiq yog‘och, o‘q-yong‘och biriktirish va zig‘ir tasmasi shovqinli emas, jim qarish uchun tanlangan.",
      ru: "Изголовье обито льном, который становится мягче с каждой стиркой, а реечное основание поддерживает матрас без скрипа и провисания. Массив, соединение «ласточкин хвост» и льняные ремни выбраны так, чтобы стареть тихо.",
    },
  "The leather is cut from a single hide and saddle-stitched by hand, so a scratch can be repaired instead of replaced. Underneath, a steam-bent oak frame holds a five-star swivel base with felt-lined casters that roll silently across hard floors.":
    {
      uz: "Charm bitta teri bo‘lakidan kesilib, qo‘lda tikilgan, shuning uchun tiralishni almashtirish o‘rniga ta‘mirlash mumkin. Ostida bug‘da egilgan eman karkas besh nurli aylanadigan asosni ushlab turadi, uning g‘ildiraklari kigiz bilan qoplangan va qattiq pol ustida jimsiz yuradi.",
      ru: "Кожа вырезана из одного куска и прошита вручную saddle-строчкой, поэтому царапину можно отремонтировать, а не выбрасывать. Под ней — гнутый паром дубовый каркас с пятилучным поворотным основанием и войлочными колёсиками, которые тихо катятся по твёрдому полу.",
    },
  "The raised lip keeps a cup, a book or a bowl of fruit from sliding off the surface, and the top is hollowed by hand until it is perfectly level. The three legs meet the top with visible wedges, tightening as the wood moves with the seasons.":
    {
      uz: "Ko‘tarilgan chet chashka, kitob yoki meva kosachasi sirg‘ib ketishiga yo‘l qo‘ymaydi; yuza qo‘lda kovlab, hamma joyi tekis qilingan. Uch oyoq ustaga ko‘rinadigan kaldirg‘ichlar bilan tutashadi va yog‘oq fasllar o‘zgarganda mustahkamlanadi.",
      ru: "Приподнятый бортик не даёт чашке, книге или чаше фруктов соскользнуть, а столешница выровнена вручную до идеальной плоскости. Три ножки соединяются с подносом видимыми клиньями и со временем затягиваются, когда дерево движется с сезонами.",
    },
  "One full-width drawer and a hidden cable channel keep the desk surface clear. The drawer is dovetailed in solid oak and runs on soft-close runners, and the oiled top can be repaired and refreshed without losing its character.":
    {
      uz: "To‘liq kenglikdagi bitta tortmasi va yashirin kabel kanali stol yuzasini toza saqlaydi. Tortma qattiq emanda qaldiroq birikmada qurilgan va yumshoq yopiluvchi mexanizmda ishlaydi, moylangan ustaxa esa ta‘mirlanib, yangilanib, o‘ziga xosligini yo‘qotmaydi.",
      ru: "Один ящик во всю ширину и скрытый кабельный канал держат столешницу чистой. Ящик собран из цельного дуба в соединение «ласточкин хвост» и ходит на доводчиках, а промасленная столешница может быть отремонтирована и обновлена, не теряя характера.",
    },

  // ── Product names, materials and colour options ──────────────────────
  "Halden Bouclé Sofa": { uz: "Halden bukle divani", ru: "Диван Halden из букле" },
  "Lumen Oak Dining Table": {
    uz: "Lumen eman ovqat stoli",
    ru: "Обеденный стол Lumen из дуба",
  },
  "Sera Slatted Sideboard": { uz: "Sera panjarali servant", ru: "Сервант Sera с рейками" },
  "Aalto Platform Bed": { uz: "Aalto platformali karavot", ru: "Кровать-платформа Aalto" },
  "Kori Leather Desk Chair": {
    uz: "Kori charm ish kursisi",
    ru: "Офисное кресло Kori из кожи",
  },
  "Ovi Round Coffee Table": {
    uz: "Ovi dumaloq kofe stoli",
    ru: "Круглый кофейный столик Ovi",
  },
  "Atlas Oak Writing Desk": {
    uz: "Atlas eman yozuv stoli",
    ru: "Письменный стол Atlas из дуба",
  },
  "Solid Walnut": { uz: "Qattiq yong‘oq", ru: "Массив ореха" },
  "Solid Oak": { uz: "Qattiq eman", ru: "Массив дуба" },
  "Bouclé & Oak": { uz: "Bukle va eman", ru: "Букле и дуб" },
  "Walnut Veneer": { uz: "Yong‘oq shponi", ru: "Шпон ореха" },
  "Walnut & Linen": { uz: "Yong‘oq va zig‘ir", ru: "Орех и лён" },
  "Full-grain Leather": { uz: "To‘liq donali charm", ru: "Кожа полного дубления" },
  Walnut: { uz: "Yong‘oq", ru: "Орех" },
  Oak: { uz: "Eman", ru: "Дуб" },
  Velvet: { uz: "Baxmal", ru: "Бархат" },
  Leather: { uz: "Charm", ru: "Кожа" },
  "Cream Bouclé": { uz: "Krem bukle", ru: "Кремовое букле" },
  Terracotta: { uz: "Terrakota", ru: "Терракота" },
  "Light Oak": { uz: "Ochiq eman", ru: "Светлый дуб" },
  Oatmeal: { uz: "Suli rang", ru: "Овсяный" },
  Forest: { uz: "O‘rmon yashili", ru: "Лесной зелёный" },
  "Natural Oak": { uz: "Tabiiy eman", ru: "Натуральный дуб" },
  "Honey Oak": { uz: "Asal rang eman", ru: "Медовый дуб" },
  Linen: { uz: "Zig‘ir", ru: "Лён" },
  Clay: { uz: "Loy rang", ru: "Глиняный" },
  Cream: { uz: "Krem", ru: "Кремовый" },
  Dark: { uz: "To‘q", ru: "Тёмный" },
  Natural: { uz: "Tabiiy", ru: "Натуральный" },

  // ── Payment result / misc ──────────────────────────────────────────────
  "Order not found": { uz: "Buyurtma topilmadi", ru: "Заказ не найден" },
  "Could not load payment status": {
    uz: "To‘lov holatini yuklab bo‘lmadi",
    ru: "Не удалось загрузить статус оплаты",
  },
  "Could not start payment": {
    uz: "To‘lovni boshlab bo‘lmadi",
    ru: "Не удалось начать оплату",
  },
  "Retry payment": { uz: "To‘lovni qayta urinish", ru: "Повторить оплату" },
  "Payment method": { uz: "To‘lov usuli", ru: "Способ оплаты" },
  "Secure payment": { uz: "Xavfsiz to‘lov", ru: "Безопасная оплата" },
  "Accepted cards": { uz: "Qabul qilinadigan kartalar", ru: "Принимаемые карты" },
  "Visa, UZCARD and HUMO cards are accepted through our payment partners.": {
    uz: "Visa, UZCARD va HUMO kartalari to‘lov hamkorlarimiz orqali qabul qilinadi.",
    ru: "Карты Visa, UZCARD и HUMO принимаются через наших платёжных партнёров.",
  },
  "Online payment is temporarily unavailable": {
    uz: "Onlayn to‘lov vaqtincha mavjud emas",
    ru: "Онлайн-оплата временно недоступна",
  },
  "Please choose cash on delivery or contact us.": {
    uz: "Iltimos, naqd pul bilan to‘lashni tanlang yoki biz bilan bog‘laning.",
    ru: "Пожалуйста, выберите оплату наличными или свяжитесь с нами.",
  },
  "This payment method is not configured yet": {
    uz: "Bu to‘lov usuli hali sozlanmagan",
    ru: "Этот способ оплаты пока не настроен",
  },
  "Choose another payment method": {
    uz: "Boshqa to‘lov usulini tanlang",
    ru: "Выберите другой способ оплаты",
  },
  "Home assembly included": {
    uz: "Uyda yig‘ish narxga kiritilgan",
    ru: "Сборка на дому включена",
  },
  "Pay now": { uz: "Hozir to‘lash", ru: "Оплатить сейчас" },
  "Checking payment…": { uz: "To‘lov tekshirilmoqda…", ru: "Проверяем оплату…" },
  "Sign in to view payment status": {
    uz: "To‘lov holatini ko‘rish uchun tizimga kiring",
    ru: "Войдите, чтобы увидеть статус оплаты",
  },
  paid: { uz: "To‘langan", ru: "Оплачено" },
  unpaid: { uz: "To‘lanmagan", ru: "Не оплачено" },
  failed: { uz: "Muvaffaqiyatsiz", ru: "Ошибка" },
  refunded: { uz: "Qaytarilgan", ru: "Возвращено" },
  Subscribe: { uz: "Obuna bo‘lish", ru: "Подписаться" },
  "Newsletter subscription failed. Please try again.": {
    uz: "Yangiliklarga obuna bo‘lish amalga oshmadi. Qayta urinib ko‘ring.",
    ru: "Не удалось подписаться на рассылку. Попробуйте ещё раз.",
  },

  // ── Customer chat ──────────────────────────────────────────────────────
  "Lumina Support": { uz: "Lumina Qo‘llab-quvvatlash", ru: "Поддержка Lumina" },
  "Chat with us": { uz: "Admin bilan suhbatlash", ru: "Чат с администратором" },
  "Clear chat": { uz: "Suhbatni tozalash", ru: "Очистить чат" },
  "Chat cleared": { uz: "Suhbat tozalandi", ru: "Чат очищен" },
  "Chat with admin": { uz: "Admin bilan suhbatlash", ru: "Чат с администратором" },
  "Start a chat": { uz: "Suhbatni boshlash", ru: "Начать чат" },
  "Ask us anything about products, delivery or custom orders.": {
    uz: "Mahsulotlar, yetkazib berish yoki individual buyurtmalar haqida istalgan savolni yozing.",
    ru: "Задавайте любые вопросы о товарах, доставке или индивидуальных заказах.",
  },
  "Your name": { uz: "Ismingiz", ru: "Ваше имя" },
  "Question about…": { uz: "Savol…", ru: "Вопрос о…" },
  "Your message": { uz: "Xabaringiz", ru: "Ваше сообщение" },
  "Type your question here…": {
    uz: "Savolingizni shu yerda yozing…",
    ru: "Введите ваш вопрос здесь…",
  },
  "Start chat": { uz: "Suhbatni boshlash", ru: "Начать чат" },
  Conversations: { uz: "Suhbatlar", ru: "Диалоги" },
  "No conversations yet": { uz: "Hali suhbatlar yo'q", ru: "Пока нет диалогов" },
  "Start a new chat to message the admin.": {
    uz: "Adminga xabar yozish uchun yangi suhbatni boshlang.",
    ru: "Начните новый чат, чтобы написать администратору.",
  },
  "Start new conversation": { uz: "Yangi suhbatni boshlash", ru: "Начать новый диалог" },
  "Choose a chat from the list to start messaging.": {
    uz: "Xabar yozish uchun ro'yxatdan suhbatni tanlang.",
    ru: "Выберите чат из списка, чтобы начать писать.",
  },
  "Please enter your email address": {
    uz: "Iltimos, email manzil kiriting",
    ru: "Пожалуйста, введите адрес электронной почты",
  },

  // ── Admin messenger ────────────────────────────────────────────────────
  All: { uz: "Barchasi", ru: "Все" },
  Resolved: { uz: "Hal qilinganlar", ru: "Решённые" },
  new: { uz: "yangi", ru: "новых" },
  now: { uz: "hozir", ru: "сейчас" },
  "just now": { uz: "hozirgina", ru: "только что" },
  "{count} min ago": { uz: "{count} daqiqa oldin", ru: "{count} мин назад" },
  "{count} h ago": { uz: "{count} soat oldin", ru: "{count} ч назад" },
  "Today date": { uz: "Bugun", ru: "Сегодня" },
  Yesterday: { uz: "Kecha", ru: "Вчера" },
  Online: { uz: "Onlayn", ru: "В сети" },
  "Last active {time}": {
    uz: "So‘nggi faollik: {time}",
    ru: "Был(а) {time}",
  },
  "Search by name…": {
    uz: "Ism bo‘yicha qidirish…",
    ru: "Поиск по имени…",
  },
  "Clear search": { uz: "Qidiruvni tozalash", ru: "Очистить поиск" },
  "No conversations found": { uz: "Suhbatlar topilmadi", ru: "Диалоги не найдены" },
  "Try a different name or order number.": {
    uz: "Boshqa ism yoki buyurtma raqamini sinab ko‘ring.",
    ru: "Попробуйте другое имя или номер заказа.",
  },
  "New messages will appear here.": {
    uz: "Yangi xabarlar shu yerda paydo bo‘ladi.",
    ru: "Новые сообщения появятся здесь.",
  },
  "Select a conversation": { uz: "Suhbatni tanlang", ru: "Выберите диалог" },
  "Choose a chat from the list to start replying.": {
    uz: "Javob yozish uchun ro‘yxatdan suhbat tanlang.",
    ru: "Выберите чат из списка, чтобы ответить.",
  },
  "Back to conversations": { uz: "Suhbatlarga qaytish", ru: "Назад к диалогам" },
  "Open order details": { uz: "Buyurtma tafsilotlarini ochish", ru: "Открыть детали заказа" },
  "Mark as resolved": { uz: "Hal qilingan deb belgilash", ru: "Отметить решённым" },
  "Reopen conversation": { uz: "Suhbatni qayta ochish", ru: "Открыть диалог заново" },
  "Delete conversation": { uz: "Suhbatni o‘chirish", ru: "Удалить диалог" },
  "Delete this conversation? All messages will be permanently removed.": {
    uz: "Bu suhbat o‘chirilsinmi? Barcha xabarlar butunlay o‘chib ketadi.",
    ru: "Удалить этот диалог? Все сообщения будут удалены безвозвратно.",
  },
  "Conversation deleted": { uz: "Suhbat o‘chirildi", ru: "Диалог удалён" },
  "Failed to delete conversation": {
    uz: "Suhbatni o‘chirib bo‘lmadi",
    ru: "Не удалось удалить диалог",
  },
  "Conversation resolved": { uz: "Suhbat hal qilindi", ru: "Диалог решён" },
  "Conversation reopened": { uz: "Suhbat qayta ochildi", ru: "Диалог открыт заново" },
  "Failed to update conversation": {
    uz: "Suhbatni yangilab bo‘lmadi",
    ru: "Не удалось обновить диалог",
  },
  "Message sent": { uz: "Xabar yuborildi", ru: "Сообщение отправлено" },
  "Failed to send message": {
    uz: "Xabarni yuborib bo‘lmadi",
    ru: "Не удалось отправить сообщение",
  },
  "Attach image": { uz: "Rasm biriktirish", ru: "Прикрепить изображение" },
  "Remove attachment": { uz: "Ilovani olib tashlash", ru: "Удалить вложение" },
  "Ready to send": { uz: "Yuborishga tayyor", ru: "Готово к отправке" },
  "Type a message…": { uz: "Xabar yozing…", ru: "Введите сообщение…" },
  "Press Enter to send · Shift + Enter for a new line": {
    uz: "Yuborish uchun Enter · yangi qator uchun Shift + Enter",
    ru: "Enter — отправить · Shift + Enter — новая строка",
  },
  "This conversation is resolved. Sending a reply will reopen it.": {
    uz: "Bu suhbat hal qilingan. Javob yuborsangiz, u qayta ochiladi.",
    ru: "Этот диалог решён. Ответ снова откроет его.",
  },
  Photo: { uz: "Rasm", ru: "Фото" },
  Items: { uz: "Buyumlar", ru: "Товары" },
  "Order details": { uz: "Buyurtma tafsilotlari", ru: "Детали заказа" },
  "No order linked to this conversation.": {
    uz: "Bu suhbatga buyurtma bog‘lanmagan.",
    ru: "К этому диалогу не привязан заказ.",
  },
  "No messages in this conversation yet.": {
    uz: "Bu suhbatda hozircha xabarlar yo‘q.",
    ru: "В этом диалоге пока нет сообщений.",
  },
  "Invalid image format. Use PNG, JPG or WebP.": {
    uz: "Rasm formati noto‘g‘ri. PNG, JPG yoki WebP ishlating.",
    ru: "Неверный формат изображения. Используйте PNG, JPG или WebP.",
  },
  "Sign out?": { uz: "Chiqmoqchimisiz?", ru: "Выйти?" },
  "Are you sure you want to sign out of the admin panel?": {
    uz: "Admin panelidan chiqishni aniq tasdiqlaysizmi?",
    ru: "Вы уверены, что хотите выйти из админ-панели?",
  },
  "Yes, sign out": { uz: "Ha, chiqish", ru: "Да, выйти" },
  "Primary admin account": { uz: "Asosiy admin hisobi", ru: "Основной админ-аккаунт" },
  "The main admin account cannot be deleted.": {
    uz: "Asosiy admin hisobini o‘chirib bo‘lmaydi.",
    ru: "Основной админ-аккаунт нельзя удалить.",
  },
  Protected: { uz: "Himoyalangan", ru: "Защищён" },
};

interface I18nContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (source: string, vars?: Record<string, string | number>) => string;
}

const fallbackContext: I18nContextValue = {
  lang: "uz",
  setLang: () => {},
  t: (source) => source,
};

const I18nContext = createContext<I18nContextValue>(fallbackContext);

function interpolate(value: string, vars?: Record<string, string | number>) {
  if (!vars) return value;
  return Object.entries(vars).reduce(
    (acc, [key, val]) => acc.replaceAll(`{${key}}`, String(val)),
    value,
  );
}

export function I18nProvider({ children }: { children: ReactNode }) {
  // Uzbek is the primary language requested by the store owner.
  const [lang, setLangState] = useState<Lang>("uz");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("lumina-lang");
      if (stored === "ru" || stored === "uz") setLangState(stored);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("lumina-lang", lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  const setLang = useCallback((next: Lang) => setLangState(next), []);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      t: (source, vars) => {
        const translated = translations[source]?.[lang] ?? source;
        return interpolate(translated, vars);
      },
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export function useTranslation() {
  return useI18n();
}
