"""Demonstration catalogue for NutriNest.

IMPORTANT: every price, stock level, rating and review below is SAMPLE DATA for
demonstration only. Prices are plausible retail figures in PKR, not verified
supplier prices. Reviews are fictional and are stored with is_sample=True and
shown with a "Sample review" label in the shop.

Product photos: Unsplash (https://unsplash.com/license), see docs/IMAGE_CREDITS.md.
"""

P = "/images/products/"
C = "/images/categories/"

CATEGORIES = [
    ("Almonds", "Badam", "almonds", "Crisp, buttery almonds, from rare Mamra to everyday California."),
    ("Cashews", "Kaju", "cashews", "Creamy whole cashews, raw or slow-roasted with a pinch of salt."),
    ("Pistachios", "Pista", "pistachios", "Roasted in-shell pistachios and vivid green peeled kernels."),
    ("Walnuts", "Akhrot", "walnuts", "Paper-shell walnuts and fresh kernels from Swat and Chitral."),
    ("Raisins", "Kishmish", "raisins", "Sun-dried golden and mixed raisins, naturally sweet."),
    ("Dates", "Khajoor", "dates", "Soft Aseel from Khairpur, Ajwa and plump Medjool dates."),
    ("Dried Apricots", "Khubani", "apricots", "Sun-dried apricots from the orchards of Hunza."),
    ("Figs", "Anjeer", "figs", "Tender, honey-sweet dried figs, rich in fibre."),
    ("Mixed Dry Fruits", "Mewa Mix", "mixed-dry-fruits", "Balanced blends for snacking, winter and travel."),
    ("Gift Boxes", "Tohfa", "gift-boxes", "Hand-packed boxes for Eid, weddings and corporate gifting."),
]

STORAGE = "Store in an airtight container in a cool, dry place. Refrigerate after opening in summer."


def v(grams: int, price: int, stock: int, compare_at: int | None = None) -> dict:
    return {"grams": grams, "price": price, "stock": stock, "compare_at": compare_at}


# (category_slug, name, slug, images, short, description, origin, flags, variants)
PRODUCTS = [
    # --- Almonds ---
    dict(
        category="almonds", name="Mamra Almonds", slug="mamra-almonds",
        images=["mamra-almonds-1", "mamra-almonds-2"],
        short="Rare, oil-rich Mamra almonds with a naturally sweet, deep flavour.",
        description=(
            "Mamra is the most prized almond variety in the region: smaller and more concave than "
            "regular almonds, with a higher natural oil content and a rich, sweet taste. Ours are "
            "hand-sorted, unpolished and never treated. Perfect soaked overnight for a morning "
            "ritual, or ground into badam milk."
        ),
        origin="Iran", ingredients="100% Mamra almonds", shelf_life="9 months",
        featured=True, bestseller=True,
        variants=[v(250, 2450, 60), v(500, 4700, 45), v(1000, 9200, 20)],
    ),
    dict(
        category="almonds", name="California Almonds", slug="california-almonds",
        images=["california-almonds-1", "california-almonds-2"],
        short="Large, crunchy everyday almonds. Great for snacking and baking.",
        description=(
            "Plump, uniform almonds with a clean crunch and mild sweetness. An everyday staple for "
            "trail mixes, halwa, kheer and baking. Raw and unsalted."
        ),
        origin="California, USA", ingredients="100% almonds", shelf_life="9 months",
        bestseller=True,
        variants=[v(250, 1150, 120), v(500, 2200, 90), v(1000, 4250, 40, 4600)],
    ),
    dict(
        category="almonds", name="Roasted & Salted Almonds", slug="roasted-salted-almonds",
        images=["roasted-almonds-1", "roasted-almonds-2"],
        short="Slow-roasted almonds finished with a light touch of sea salt.",
        description=(
            "We dry-roast our almonds in small batches until golden, then season them lightly with "
            "sea salt. No oil, no artificial flavouring: just a deeply nutty, moreish snack."
        ),
        origin="Roasted in Lahore", ingredients="Almonds, sea salt", shelf_life="6 months",
        variants=[v(250, 1300, 70), v(500, 2500, 50)],
    ),
    # --- Cashews ---
    dict(
        category="cashews", name="Whole Cashews W240", slug="whole-cashews-w240",
        images=["whole-cashews-1", "whole-cashews-2"],
        short="Jumbo W240-grade whole cashews: creamy, crunchy and unbroken.",
        description=(
            "W240 means roughly 240 kernels per pound: a large, premium grade. These cashews are "
            "ivory-white, whole and naturally creamy. Enjoy them raw or use them for rich kormas "
            "and desserts."
        ),
        origin="Vietnam", ingredients="100% cashew kernels", shelf_life="9 months",
        featured=True, bestseller=True,
        variants=[v(250, 1350, 80), v(500, 2600, 60), v(1000, 5000, 25)],
    ),
    dict(
        category="cashews", name="Roasted & Salted Cashews", slug="roasted-salted-cashews",
        images=["roasted-cashews-1", "roasted-cashews-2"],
        short="Golden roasted cashews with a delicate salt finish.",
        description=(
            "Whole cashews dry-roasted to a light golden colour and seasoned with a whisper of sea "
            "salt. A crowd favourite for guests and tea-time."
        ),
        origin="Roasted in Lahore", ingredients="Cashews, sea salt", shelf_life="6 months",
        variants=[v(250, 1450, 50, 1600), v(500, 2800, 35, 3100)],
    ),
    dict(
        category="cashews", name="Cashew Splits", slug="cashew-splits",
        images=["cashew-splits-1"],
        short="Halved cashews at a friendlier price. Ideal for cooking.",
        description=(
            "The same quality cashews, naturally split during processing. Perfect for biryani, "
            "pulao, sheer khurma and baking, where whole nuts are not needed."
        ),
        origin="Vietnam", ingredients="100% cashew kernels", shelf_life="9 months",
        variants=[v(250, 1050, 40), v(500, 2000, 30), v(1000, 3850, 12)],
    ),
    # --- Pistachios ---
    dict(
        category="pistachios", name="Roasted Salted Pistachios", slug="roasted-salted-pistachios",
        images=["roasted-pistachios-1", "roasted-pistachios-2"],
        short="Naturally opened, in-shell pistachios, roasted and lightly salted.",
        description=(
            "Large Akbari-style pistachios that open naturally as they ripen, roasted with brine "
            "for an even, light saltiness. Satisfying to crack and impossible to stop eating."
        ),
        origin="Iran", ingredients="Pistachios, salt", shelf_life="9 months",
        featured=True, bestseller=True,
        variants=[v(250, 1900, 90), v(500, 3650, 60, 3950), v(1000, 7100, 30)],
    ),
    dict(
        category="pistachios", name="Peeled Pistachio Kernels", slug="pistachio-kernels",
        images=["pistachio-kernels-1"],
        short="Vivid green shelled pistachio kernels for desserts and snacking.",
        description=(
            "Shelled, unsalted pistachio kernels with a vivid green colour and buttery flavour. "
            "The finishing touch for kheer, kulfi, firni and mithai."
        ),
        origin="Iran", ingredients="100% pistachio kernels", shelf_life="6 months",
        variants=[v(250, 2600, 35), v(500, 5050, 20), v(1000, 9900, 8)],
    ),
    dict(
        category="pistachios", name="Natural Unsalted Pistachios", slug="natural-pistachios",
        images=["natural-pistachios-1"],
        short="In-shell pistachios, roasted without salt. Pure, clean flavour.",
        description=(
            "For those watching their salt intake: in-shell pistachios dry-roasted with nothing "
            "added, so the natural sweetness comes through."
        ),
        origin="Iran", ingredients="100% pistachios", shelf_life="9 months",
        variants=[v(250, 1850, 45), v(500, 3550, 30)],
    ),
    # --- Walnuts ---
    dict(
        category="walnuts", name="Walnut Kernels (Akhrot Giri)", slug="walnut-kernels",
        images=["walnut-kernels-1", "walnut-kernels-2"],
        short="Light, fresh walnut halves from northern Pakistan, rich in omega-3.",
        description=(
            "Light-coloured walnut halves and quarters, carefully shelled from the new season's "
            "crop. Mild, never bitter, and rich in plant omega-3. Add them to your breakfast, "
            "salads and brownies."
        ),
        origin="Swat & Chitral, Pakistan", ingredients="100% walnut kernels",
        shelf_life="6 months", bestseller=True,
        variants=[v(250, 1250, 75), v(500, 2400, 55), v(1000, 4600, 20)],
    ),
    dict(
        category="walnuts", name="Kaghzi Walnuts in Shell", slug="kaghzi-walnuts",
        images=["kaghzi-walnuts-1", "kaghzi-walnuts-2", "kaghzi-walnuts-3"],
        short="Thin 'paper-shell' walnuts you can crack by hand.",
        description=(
            "Kaghzi means paper: these walnuts have shells so thin you can crack them in your "
            "palm. The shell keeps the kernel fresh for longer, a winter tradition across Pakistan."
        ),
        origin="Swat, Pakistan", ingredients="Walnuts in shell", shelf_life="12 months",
        variants=[v(500, 950, 100), v(1000, 1800, 60)],
    ),
    # --- Raisins ---
    dict(
        category="raisins", name="Golden Raisins (Kishmish)", slug="golden-raisins",
        images=["golden-raisins-1"],
        short="Plump, honey-gold raisins with a bright, sweet-tart taste.",
        description=(
            "Seedless golden raisins, plump and juicy, with a bright fruity sweetness. Essential "
            "for pulao, zarda and sheer khurma, and wonderful by the handful."
        ),
        origin="Afghanistan", ingredients="Raisins", shelf_life="12 months", bestseller=True,
        variants=[v(250, 450, 150), v(500, 850, 100), v(1000, 1600, 50)],
    ),
    dict(
        category="raisins", name="Mixed Afghani Raisins", slug="mixed-raisins",
        images=["mixed-raisins-1"],
        short="A colourful mix of black, red and golden raisins.",
        description=(
            "Three kinds of raisins in one pack: deep black, ruby red and golden. Each brings its "
            "own sweetness and texture to breakfasts, desserts and trail mixes."
        ),
        origin="Afghanistan", ingredients="Black, red and golden raisins", shelf_life="12 months",
        variants=[v(250, 500, 80), v(500, 950, 60)],
    ),
    # --- Dates ---
    dict(
        category="dates", name="Aseel Dates (Khairpur)", slug="aseel-dates",
        images=["aseel-dates-1", "aseel-dates-2"],
        short="Pakistan's own Aseel dates from Khairpur: soft, rich and caramel-sweet.",
        description=(
            "Aseel is the pride of Khairpur, Sindh: a soft, amber-coloured date with a rich "
            "caramel sweetness. Ideal for iftar, smoothies and everyday snacking."
        ),
        origin="Khairpur, Sindh, Pakistan", ingredients="100% Aseel dates",
        shelf_life="6 months", featured=True,
        variants=[v(500, 650, 120, 750), v(1000, 1200, 80, 1400)],
    ),
    dict(
        category="dates", name="Ajwa Dates", slug="ajwa-dates",
        images=["ajwa-dates-1", "ajwa-dates-2"],
        short="Dark, soft and prized Ajwa dates with a gentle, prune-like sweetness.",
        description=(
            "Ajwa dates are small, near-black and wonderfully soft, with a mild sweetness and a "
            "gentle prune-like finish. A treasured gift, especially during Ramadan."
        ),
        origin="Madinah, Saudi Arabia", ingredients="100% Ajwa dates", shelf_life="9 months",
        bestseller=True,
        variants=[v(250, 1600, 60), v(500, 3100, 40), v(1000, 6000, 15)],
    ),
    dict(
        category="dates", name="Medjool Dates", slug="medjool-dates",
        images=["medjool-dates-1", "medjool-dates-2", "medjool-dates-3"],
        short="The 'king of dates': large, juicy and fudge-like.",
        description=(
            "Exceptionally large and moist, Medjool dates have a fudge-like texture and notes of "
            "toffee and honey. Stuff them with nuts for an elegant dessert."
        ),
        origin="Jordan", ingredients="100% Medjool dates", shelf_life="6 months",
        variants=[v(250, 1900, 45), v(500, 3700, 30), v(1000, 7200, 6)],
    ),
    # --- Apricots ---
    dict(
        category="apricots", name="Hunza Dried Apricots", slug="hunza-apricots",
        images=["hunza-apricots-1"],
        short="Sun-dried, unsulphured apricots from the valleys of Hunza.",
        description=(
            "Grown in the high orchards of Hunza and dried naturally in the mountain sun, without "
            "sulphur. That's why they are a deeper amber colour and taste intensely of real "
            "apricot. Soak and stew for khubani ka meetha."
        ),
        origin="Hunza, Gilgit-Baltistan, Pakistan", ingredients="100% apricots",
        shelf_life="9 months", featured=True,
        variants=[v(250, 650, 90), v(500, 1250, 70), v(1000, 2400, 30)],
    ),
    dict(
        category="apricots", name="Golden Pitted Apricots", slug="golden-pitted-apricots",
        images=["golden-apricots-1"],
        short="Soft, bright pitted apricots. Ready to eat.",
        description=(
            "Juicy pitted apricots with a soft bite and a sunny, tangy-sweet flavour. Lovely "
            "chopped into oats, salads and baking."
        ),
        origin="Turkey", ingredients="Apricots, sulphur dioxide (preservative)",
        shelf_life="12 months",
        variants=[v(250, 750, 60), v(500, 1450, 40, 1600)],
    ),
    # --- Figs ---
    dict(
        category="figs", name="Premium Dried Figs (Anjeer)", slug="dried-figs",
        images=["dried-figs-1", "dried-figs-2"],
        short="Tender, honey-sweet figs packed with fibre and crunchy seeds.",
        description=(
            "Soft, naturally sweet figs with a satisfying crunch of tiny seeds. A traditional "
            "winter food, often soaked overnight in milk or water."
        ),
        origin="Afghanistan", ingredients="100% figs", shelf_life="9 months", bestseller=True,
        variants=[v(250, 1400, 55), v(500, 2700, 35), v(1000, 5200, 4)],
    ),
    # --- Mixed ---
    dict(
        category="mixed-dry-fruits", name="Royal Mixed Dry Fruits", slug="royal-mixed-dry-fruits",
        images=["royal-mix-1", "royal-mix-2"],
        short="Almonds, cashews, pistachios, walnuts and raisins in one premium blend.",
        description=(
            "Our signature blend: Mamra almonds, W240 cashews, roasted pistachios, walnut kernels "
            "and golden raisins, balanced for flavour and texture. A complete winter mewa in one "
            "bag."
        ),
        origin="Blended in Lahore",
        ingredients="Almonds, cashews, pistachios, walnuts, golden raisins",
        shelf_life="6 months", featured=True, bestseller=True,
        variants=[v(250, 1500, 70), v(500, 2900, 50), v(1000, 5600, 25, 6200)],
    ),
    dict(
        category="mixed-dry-fruits", name="Berry & Nut Trail Mix", slug="berry-nut-trail-mix",
        images=["trail-mix-1"],
        short="Nuts with tangy dried cranberries for an energising snack.",
        description=(
            "Walnuts, almonds, pistachios and cashews tossed with tart dried cranberries. Made for "
            "lunchboxes, gym bags and long drives."
        ),
        origin="Blended in Lahore",
        ingredients="Walnuts, almonds, pistachios, cashews, dried cranberries (sugar)",
        shelf_life="6 months",
        variants=[v(250, 1100, 60), v(500, 2100, 40)],
    ),
    dict(
        category="mixed-dry-fruits", name="Winter Wellness Mix", slug="winter-wellness-mix",
        images=["winter-mix-1"],
        short="A warming mix of nuts, kernels and seeds for cold months.",
        description=(
            "Inspired by the winter mewa our grandparents swore by: almonds, walnuts, chilgoza-style "
            "kernels, cashews and melon seeds for steady energy through cold days."
        ),
        origin="Blended in Lahore",
        ingredients="Almonds, walnuts, cashews, pumpkin & melon seeds",
        shelf_life="6 months",
        variants=[v(250, 1250, 0), v(500, 2400, 0)],  # intentionally out of stock (demo)
    ),
    # --- Gift boxes ---
    dict(
        category="gift-boxes", name="Heritage Wooden Gift Box", slug="heritage-wooden-gift-box",
        images=["heritage-gift-box-1"],
        short="A glass-lidded wooden box with four premium dry fruits.",
        description=(
            "Our most elegant gift: a reusable wooden box with a glass lid, holding Mamra almonds, "
            "W240 cashews, roasted pistachios and Ajwa dates in separate compartments. Includes a "
            "handwritten card."
        ),
        origin="Packed in Lahore",
        ingredients="Mamra almonds, cashews, pistachios, Ajwa dates",
        shelf_life="6 months", featured=True,
        variants=[v(500, 5500, 25), v(1000, 9800, 12, 10800)],
    ),
    dict(
        category="gift-boxes", name="Eid Celebration Platter", slug="eid-celebration-platter",
        images=["eid-platter-1"],
        short="A festive serving board of six dry fruits, ready to share.",
        description=(
            "Six favourites arranged on a reusable serving board: almonds, cashews, pistachios, "
            "walnuts, golden raisins and dates. Ready to place on the table when guests arrive."
        ),
        origin="Packed in Lahore",
        ingredients="Almonds, cashews, pistachios, walnuts, raisins, dates",
        shelf_life="4 months", bestseller=True,
        variants=[v(750, 4200, 30), v(1500, 7900, 15)],
    ),
    dict(
        category="gift-boxes", name="Six-Jar Tasting Collection", slug="six-jar-tasting-collection",
        images=["tasting-collection-1", "tasting-collection-2"],
        short="Six small jars to discover our range, a thoughtful corporate gift.",
        description=(
            "Six 100g jars of our best-loved dry fruits and nuts, presented in a kraft gift box. "
            "Popular for corporate gifting; contact us for bulk orders and custom branding."
        ),
        origin="Packed in Lahore",
        ingredients="Assorted nuts and dried fruits (varies by season)",
        shelf_life="6 months",
        variants=[v(600, 3600, 40)],
    ),
]

COUPONS = [
    dict(code="WELCOME10", description="10% off orders over Rs 1,500 (max Rs 1,000)",
         discount_type="percent", value=10, min_order_amount=1500, max_discount_amount=1000),
    dict(code="EID500", description="Rs 500 off orders above Rs 5,000",
         discount_type="fixed", value=500, min_order_amount=5000, max_discount_amount=None),
]

# Fictional demo customers (example.com addresses never receive mail).
DEMO_CUSTOMERS = [
    ("Ayesha Khan", "ayesha.khan@example.com", "03001234567", "Lahore",
     "House 12, Street 4, DHA Phase 5", "54000"),
    ("Bilal Ahmed", "bilal.ahmed@example.com", "03111234567", "Karachi",
     "Flat 3B, Clifton Block 2", "75600"),
    ("Sana Malik", "sana.malik@example.com", "03211234567", "Islamabad",
     "House 7, Street 22, F-8/2", "44000"),
    ("Usman Tariq", "usman.tariq@example.com", "03331234567", "Rawalpindi",
     "House 45, Satellite Town B-Block", "46000"),
    ("Fatima Noor", "fatima.noor@example.com", "03451234567", "Peshawar",
     "House 9, Hayatabad Phase 3", "25000"),
    ("Hamza Siddiqui", "hamza.siddiqui@example.com", "03021234567", "Multan",
     "House 101, Gulgasht Colony", "60000"),
]

# Fictional reviews (slug, author, city, rating, title, body), stored with is_sample=True.
SAMPLE_REVIEWS = [
    ("mamra-almonds", "Ayesha K.", "Lahore", 5, "Genuinely Mamra",
     "You can tell the difference immediately: small, sweet and full of oil. "
     "I soak five every night for my children."),
    ("mamra-almonds", "Imran S.", "Karachi", 5, "Worth the price",
     "Expensive, but these are the real thing. Packaging kept them perfectly fresh."),
    ("mamra-almonds", "Rabia H.", "Faisalabad", 4, None,
     "Lovely quality. Delivery took four days to Faisalabad but arrived well sealed."),
    ("whole-cashews-w240", "Bilal A.", "Karachi", 5, "Huge and creamy",
     "Biggest cashews I've bought online. Hardly any broken pieces."),
    ("whole-cashews-w240", "Nadia R.", "Lahore", 4, None,
     "Very fresh and crunchy. Will order the 1kg next time."),
    ("roasted-salted-pistachios", "Sana M.", "Islamabad", 5, "Perfect salt level",
     "Almost every shell is open and the salt is just right. My whole family loves them."),
    ("roasted-salted-pistachios", "Kashif J.", "Rawalpindi", 4, None,
     "Good size pistachios. A few closed shells, but overall excellent."),
    ("walnut-kernels", "Usman T.", "Rawalpindi", 5, "Not bitter at all",
     "Light-coloured, fresh walnuts. No bitterness, unlike the supermarket ones."),
    ("aseel-dates", "Fatima N.", "Peshawar", 5, "Taste of home",
     "Soft and sweet, exactly like the Khairpur dates my nani used to bring."),
    ("ajwa-dates", "Hamza S.", "Multan", 5, "Beautiful gift",
     "Bought these for my parents for Ramadan. Fresh, soft and nicely packed."),
    ("hunza-apricots", "Zainab A.", "Gilgit", 5, "Real Hunza khubani",
     "Darker than the shiny ones in shops, and so much more flavour. Made khubani ka meetha."),
    ("dried-figs", "Saad M.", "Lahore", 4, None, "Soft and sweet. I soak them in milk overnight."),
    ("royal-mixed-dry-fruits", "Mariam Q.", "Karachi", 5, "Our winter staple",
     "Great balance of nuts and raisins. Much better value than buying separately."),
    ("royal-mixed-dry-fruits", "Ali R.", "Islamabad", 4, None,
     "Good quality mix. Would love slightly more pistachios."),
    ("heritage-wooden-gift-box", "Hira F.", "Lahore", 5, "Stunning presentation",
     "Sent this to my in-laws for Eid. The wooden box is beautiful and reusable."),
    ("eid-celebration-platter", "Omar K.", "Karachi", 5, "Guests loved it",
     "Put it straight on the table at our Eid lunch. Everyone asked where it was from."),
    ("golden-raisins", "Sadia B.", "Hyderabad", 4, None,
     "Plump and clean, no sticks or stones. Good for zarda."),
    ("california-almonds", "Tariq M.", "Sialkot", 4, None,
     "Good everyday almonds at a fair price."),
]
