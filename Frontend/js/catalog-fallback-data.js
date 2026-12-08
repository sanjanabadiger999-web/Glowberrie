// GlowBerrie catalogue fallback data.
//
// Mirrors the real products stored in the catalogue migration
// (V8__add_remaining_skincare_products.sql): 100 products across 8 categories.
// Used only by js/product-showcase.js when the catalogue API cannot be reached,
// so the homepage can still show every product. The live API always wins.
//
// Image URLs are the catalogue's own image URLs, with the same three
// replacements applied by js/catalog.js. Missing/broken images fall back to an
// initial-letter placeholder in the UI.

export const CATALOG_FALLBACK_PRODUCTS = [
    {
        "pid":  1,
        "category":  "Cleansers",
        "productName":  "Gentle Hydrating Face Cleanser",
        "imageUrl":  "https://plain-apac-prod-public.komododecks.com/202611/30/KOtUAthr5rza4mMLXmVj/image.jpg"
    },
    {
        "pid":  2,
        "category":  "Cleansers",
        "productName":  "Vitamin C Brightening Cleanser",
        "imageUrl":  "assets/products/p2.webp"
    },
    {
        "pid":  3,
        "category":  "Cleansers",
        "productName":  "Niacinamide Oil-Control Cleanser",
        "imageUrl":  "https://plain-apac-prod-public.komododecks.com/202611/30/L28UOpQ2u8ZuxttrfCq2/image.png"
    },
    {
        "pid":  4,
        "category":  "Cleansers",
        "productName":  "Salicylic Acid Acne Cleanser",
        "imageUrl":  "https://luxiface.com/cdn/shop/files/k-idol-pore-care-tone-set-phabha-inspired-2.jpg?v=1774424662"
    },
    {
        "pid":  5,
        "category":  "Cleansers",
        "productName":  "Hyaluronic Acid Hydrating Cleanser",
        "imageUrl":  "https://www.twasa.com/cdn/shop/files/twasa-best-niacinamide-face-wash-for-oily-skin-acne-prone-pigmentation-sensitive-skin-facial-cleanser.jpg?v=1732712310"
    },
    {
        "pid":  6,
        "category":  "Cleansers",
        "productName":  "Ceramide Barrier Cleanser",
        "imageUrl":  "https://m.media-amazon.com/images/I/41VFIJb4xmL._AC_UF1000,1000_QL80_.jpg"
    },
    {
        "pid":  7,
        "category":  "Cleansers",
        "productName":  "Green Tea Gel Cleanser",
        "imageUrl":  "https://images-static.nykaa.com/media/catalog/product/b/b/bbed6a8PLUMX00001019_01.jpg?tr=w-500"
    },
    {
        "pid":  8,
        "category":  "Cleansers",
        "productName":  "Aloe Vera Soothing Cleanser",
        "imageUrl":  "https://m.media-amazon.com/images/I/61WckhsxikL._AC_UF1000,1000_QL80_.jpg"
    },
    {
        "pid":  9,
        "category":  "Cleansers",
        "productName":  "Rice Water Brightening Cleanser",
        "imageUrl":  "https://encrypted-tbn2.gstatic.com/shopping?q=tbn:ANd9GcQe63osjMddkklYJNKxhdksmLaH5qHlLsunte8dch5TF0ihg9cqLV0MBKxSETkp94TWlI5wvVX6E1UuS4frekuJdgc8BuyzJx-VZlKHWIc42Smh49FzuFI5xw"
    },
    {
        "pid":  10,
        "category":  "Cleansers",
        "productName":  "Tea Tree Acne Cleanser",
        "imageUrl":  "https://plumgoodness.com/cdn/shop/files/Listing_1st_Tile_GT_FW_150ml_1001x1001_px.webp?v=1779351297\u0026width=800"
    },
    {
        "pid":  11,
        "category":  "Cleansers",
        "productName":  "Oat Milk Gentle Cleanser",
        "imageUrl":  "https://encrypted-tbn1.gstatic.com/shopping?q=tbn:ANd9GcT1f4KltXz-cwaX4y9dyLFElJLrJkgzwpia4DTMETL3zNDItklwvyTdK1CHHN86QsRuHHXiHR-ek24uQIe_rryPUzH579d75YOaslQg4rNzRYvdwVU76YZdnFI"
    },
    {
        "pid":  12,
        "category":  "Cleansers",
        "productName":  "Charcoal Detox Cleanser",
        "imageUrl":  "https://media6.ppl-media.com/tr:h-750,w-750,c-at_max,dpr-2,q-40,f-avif/static/img/product/348745/good-vibes-activated-charcoal-skin-purifying-face-wash-120-ml_1_display_1734592726_cfa56676.jpg"
    },
    {
        "pid":  13,
        "category":  "Cleansers",
        "productName":  "Papaya Enzyme Cleanser",
        "imageUrl":  "https://m.media-amazon.com/images/I/61jSr-4T2LL._AC_UF1000,1000_QL80_.jpg"
    },
    {
        "pid":  14,
        "category":  "Cleansers",
        "productName":  "Micellar Cleansing Water",
        "imageUrl":  "https://www.simpleskincare.in/cdn/shop/files/27280_H_1000x1000.jpg?v=1790240502"
    },
    {
        "pid":  15,
        "category":  "Cleansers",
        "productName":  "Cleansing Balm",
        "imageUrl":  "https://media6.ppl-media.com/tr:h-750,w-750,c-at_max,dpr-2,q-40,f-avif/static/img/product/378915/nybae-soothing-lavender-cleansing-balm_9_display_1742634793_08ac66c3.jpg"
    },
    {
        "pid":  16,
        "category":  "Toners \u0026 Essences",
        "productName":  "Hyaluronic Acid Hydrating Toner",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTn4mrsv0Q7_vb1lEZxPrCEnEfIOCAeKfkARTFLU1mUKQ\u0026s"
    },
    {
        "pid":  17,
        "category":  "Toners \u0026 Essences",
        "productName":  "Niacinamide Balancing Toner",
        "imageUrl":  "https://insightcosmetics.in/cdn/shop/files/Toner_02_6b4b61b6-8dfa-418b-9dca-bb5a1e0ad508.jpg?v=1785924105\u0026width=1500"
    },
    {
        "pid":  18,
        "category":  "Toners \u0026 Essences",
        "productName":  "Rice Water Brightening Toner",
        "imageUrl":  "https://m.media-amazon.com/images/I/61yzf2F1idL._AC_UF1000,1000_QL80_.jpg"
    },
    {
        "pid":  19,
        "category":  "Toners \u0026 Essences",
        "productName":  "Green Tea Soothing Toner",
        "imageUrl":  "https://m.media-amazon.com/images/I/41DmCFHRpGL.jpg"
    },
    {
        "pid":  20,
        "category":  "Toners \u0026 Essences",
        "productName":  "Salicylic Acid Exfoliating Toner",
        "imageUrl":  "https://www.twasa.com/cdn/shop/files/salicylic-acid-toner_1162x.jpg?v=1759926518"
    },
    {
        "pid":  21,
        "category":  "Toners \u0026 Essences",
        "productName":  "PHA Gentle Toner",
        "imageUrl":  "https://m.media-amazon.com/images/I/516tmPGMBML.jpg"
    },
    {
        "pid":  22,
        "category":  "Toners \u0026 Essences",
        "productName":  "Centella Calming Toner",
        "imageUrl":  "https://assets.foyforyou.com/public/8809576261196_1_4f33d47ad7.jpg?w=1080\u0026q=75\u0026f=avif"
    },
    {
        "pid":  23,
        "category":  "Toners \u0026 Essences",
        "productName":  "Milky Barrier Toner",
        "imageUrl":  "https://letshyphen.com/cdn/shop/files/ceramide_towner_1.webp?v=1793171136\u0026width=750"
    },
    {
        "pid":  24,
        "category":  "Toners \u0026 Essences",
        "productName":  "Rose Water Face Mist",
        "imageUrl":  "https://media6.ppl-media.com/tr:h-750,w-750,c-at_max,dpr-2,q-40,f-avif/static/img/product/363910/alps-goodness-100-percentage-pure-rose-water-100ml-44_11_display_1792495427_3ddcc278.jpg"
    },
    {
        "pid":  25,
        "category":  "Toners \u0026 Essences",
        "productName":  "Hydrating Facial Essence",
        "imageUrl":  "https://plumgoodness.com/cdn/shop/files/Combo-SKUs-Glassic-Duo-1st-Tile-1001x1001-px_14ca24ee-61da-4604-ba92-3deb40e04a23.webp?v=1779360834\u0026width=800"
    },
    {
        "pid":  26,
        "category":  "Serums",
        "productName":  "10% Niacinamide Serum",
        "imageUrl":  "https://plumgoodness.com/cdn/shop/files/01_2dc400a7-87bb-408d-bbc6-ed886c0f2eae.jpg?v=1791879835\u0026width=800"
    },
    {
        "pid":  27,
        "category":  "Serums",
        "productName":  "5% Niacinamide Serum",
        "imageUrl":  "https://m.media-amazon.com/images/I/41+3X0stvcL._SX679_.jpg"
    },
    {
        "pid":  28,
        "category":  "Serums",
        "productName":  "Vitamin C Serum",
        "imageUrl":  "https://sfycdn.speedsize.com/56385b25-4e17-4a9a-9bec-c421c18686fb/beminimalist.co/cdn/shop/files/Vit16New.png?crop=center\u0026height=1260\u0026v=1721398127\u0026width=840"
    },
    {
        "pid":  29,
        "category":  "Serums",
        "productName":  "Hyaluronic Acid Serum",
        "imageUrl":  "https://m.media-amazon.com/images/I/8123FgquDzL._AC_UF1000,1000_QL80_.jpg"
    },
    {
        "pid":  30,
        "category":  "Serums",
        "productName":  "Alpha Arbutin Serum",
        "imageUrl":  "https://sfycdn.speedsize.com/56385b25-4e17-4a9a-9bec-c421c18686fb/beminimalist.co/cdn/shop/files/AlphaArNew.png?crop=center\u0026height=1260\u0026v=1721397838\u0026width=840"
    },
    {
        "pid":  31,
        "category":  "Serums",
        "productName":  "Salicylic Acid Serum",
        "imageUrl":  "https://sfycdn.speedsize.com/56385b25-4e17-4a9a-9bec-c421c18686fb/beminimalist.co/cdn/shop/products/SalicylicAcid2_1200-1-min.png?crop=center\u0026height=1260\u0026v=1646458899\u0026width=840"
    },
    {
        "pid":  32,
        "category":  "Serums",
        "productName":  "Azelaic Acid Serum",
        "imageUrl":  "https://zeelabpharmacy.com/uploads/files/1rx-azelaic-acid-face-serum-01.webp"
    },
    {
        "pid":  33,
        "category":  "Serums",
        "productName":  "Tranexamic Acid Serum",
        "imageUrl":  "https://cloudinary.images-iherb.com/image/upload/f_auto,q_auto:eco/images/tob/tob82592/l/17.jpg"
    },
    {
        "pid":  34,
        "category":  "Serums",
        "productName":  "Retinol Serum",
        "imageUrl":  "https://thedermaco.com/cdn/shop/files/0.3__retinol_serum.jpg?v=1758286519\u0026width=1100"
    },
    {
        "pid":  35,
        "category":  "Serums",
        "productName":  "Peptide Serum",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQIaN6YRC8UT9yN8k-O9ZOou570E-HNqzXbopmVWUsriCSoE5Ke2KJEWwQY\u0026s=10"
    },
    {
        "pid":  36,
        "category":  "Serums",
        "productName":  "Ceramide Serum",
        "imageUrl":  "https://cloudinary.images-iherb.com/image/upload/f_auto,q_auto:eco/images/cet/cet85174/v/17.jpg"
    },
    {
        "pid":  37,
        "category":  "Serums",
        "productName":  "Centella Cica Serum",
        "imageUrl":  "https://kbeautynotes.com/wp-content/uploads/2022/06/SKIN1004-Hyalu-Cica-Blue-Serum.jpg"
    },
    {
        "pid":  38,
        "category":  "Serums",
        "productName":  "Kojic Acid Serum",
        "imageUrl":  "https://cdn.tirabeauty.com/v2/billowing-snowflake-434234/tira-p/wrkr/products/pictures/item/free/resize-w:1080/1084819/WoOywJqJd-1084819_1.jpg"
    },
    {
        "pid":  39,
        "category":  "Serums",
        "productName":  "Licorice Root Serum",
        "imageUrl":  "https://assets.myntassets.com/assets/images/2025/SEPTEMBER/10/ayFpBtps_81f5556c30e64499a30d61f50ccff645.jpg"
    },
    {
        "pid":  40,
        "category":  "Serums",
        "productName":  "Green Tea Serum",
        "imageUrl":  "https://media6.ppl-media.com/tr:h-750,w-750,c-at_max,dpr-2,q-40/static/img/product/313427/innisfree-green-tea-seed-serum-80-ml-16_1_display_1686292284_20135ad7.jpg"
    },
    {
        "pid":  41,
        "category":  "Serums",
        "productName":  "Rice Water Serum",
        "imageUrl":  "https://www.usaindiacart.com/cdn/shop/files/51nbUmsxrIL_890a10e9-d43d-40b3-b44e-c22a28b1e8f7.jpg?v=1793013069\u0026width=990"
    },
    {
        "pid":  42,
        "category":  "Serums",
        "productName":  "Vitamin E Serum",
        "imageUrl":  "https://media6.ppl-media.com/tr:h-750,w-750,c-at_max,dpr-2,q-40,f-avif/static/img/product/358540/good-vibes-age-defying-vitamin-c-and-e-face-serum-30ml-gt_6_display_1712218279_f86ea5ea.jpg"
    },
    {
        "pid":  43,
        "category":  "Serums",
        "productName":  "Squalane Serum",
        "imageUrl":  "https://cloudinary.images-iherb.com/image/upload/f_auto,q_auto:eco/images/snr/snr31061/v/17.jpg"
    },
    {
        "pid":  44,
        "category":  "Serums",
        "productName":  "Multi-Peptide Anti-Aging Serum",
        "imageUrl":  "https://letshyphen.com/cdn/shop/files/Copy_of_Card_1.jpg?v=1767006177\u0026width=750"
    },
    {
        "pid":  45,
        "category":  "Serums",
        "productName":  "Pore-Minimizing Serum",
        "imageUrl":  "https://www.caretobeauty.com/cdn-cgi/image/width=1600,height=1600,f=auto/media/catalog/product//m/e/medicube-zero-pore-serum-2-0-37ml.jpg"
    },
    {
        "pid":  46,
        "category":  "Serums",
        "productName":  "Acne Spot Serum",
        "imageUrl":  "https://thedeconstruct.in/cdn/shop/files/clearing.webp?v=1780471648\u0026width=1100"
    },
    {
        "pid":  47,
        "category":  "Serums",
        "productName":  "Dark Spot Correcting Serum",
        "imageUrl":  "https://m.media-amazon.com/images/I/61wdCA1y0OL._AC_UF1000,1000_QL80_.jpg"
    },
    {
        "pid":  48,
        "category":  "Serums",
        "productName":  "Barrier Repair Serum",
        "imageUrl":  "https://www.caretobeauty.com/cdn-cgi/image/width=1600,height=1600,f=auto/media/catalog/product//t/h/the-ordinary-soothing-barrier-support-serum-30ml.jpg"
    },
    {
        "pid":  49,
        "category":  "Serums",
        "productName":  "Glow Boosting Serum",
        "imageUrl":  "https://www.caretobeauty.com/cdn-cgi/image/width=1600,height=1600,f=auto/media/catalog/product//m/e/medicube-glutathione-glow-serum-30g.jpg"
    },
    {
        "pid":  50,
        "category":  "Serums",
        "productName":  "Under-Eye Serum",
        "imageUrl":  "https://thedermaco.com/cdn/shop/files/5_caffiene_serum_fy1glk9capyvca0o.jpg?v=1758286528\u0026width=713"
    },
    {
        "pid":  51,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Oil-Free Gel Moisturizer",
        "imageUrl":  "https://www.reequil.com/cdn/shop/files/Oil_free_moisturiser_ea5d3f71-dc0e-45f3-9fbb-53988ec99340.webp?v=1788196661\u0026width=1946"
    },
    {
        "pid":  52,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Hyaluronic Acid Moisturizer",
        "imageUrl":  "https://m.media-amazon.com/images/I/51YTdG8RPSL._AC_UF1000,1000_QL80_.jpg"
    },
    {
        "pid":  53,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Ceramide Barrier Cream",
        "imageUrl":  "https://thefaceshop.in/cdn/shop/files/1_e1f753a2-b048-44f9-8b64-574633099485.jpg?v=1759488346"
    },
    {
        "pid":  54,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Niacinamide Moisturizer",
        "imageUrl":  "https://www.drsheths.com/cdn/shop/files/1_0024b838-1ff8-4f56-b6ae-e2a76f2898af.jpg?v=1732170810"
    },
    {
        "pid":  55,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Vitamin C Moisturizer",
        "imageUrl":  "https://images-static.nykaa.com/media/catalog/product/tr:h-800,w-800,cm-pad_resize/e/9/e9e5b79DOTKE00000054l_1.jpg"
    },
    {
        "pid":  56,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Aloe Vera Gel Moisturizer",
        "imageUrl":  "https://himalayawellness.in/cdn/shop/products/MOISTURIZIN-ALOE-VERA-FACE-GEL-100ML.jpg?v=1631178946"
    },
    {
        "pid":  57,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Cica Soothing Cream",
        "imageUrl":  "https://karissakart.com/cdn/shop/files/FCLCicaSoothingCreme50gm01.webp?v=1738299810\u0026width=1400"
    },
    {
        "pid":  58,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Oat Barrier Cream",
        "imageUrl":  "https://plumgoodness.com/cdn/shop/files/Listing_1st_Tile_Oat_Face_Cream_1001x1001_px.webp?v=1776937678\u0026width=1024"
    },
    {
        "pid":  59,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Squalane Moisturizer",
        "imageUrl":  "https://discoverpilgrim.com/cdn/shop/files/1.2_e9ded1b8-2dd4-4fa1-bfc7-b1efe3b2642b.jpg?v=1762865025\u0026width=800"
    },
    {
        "pid":  60,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Peptide Anti-Aging Cream",
        "imageUrl":  "https://www.caretobeauty.com/cdn-cgi/image/width=1600,height=1600,f=auto/media/catalog/product//c/e/cerave-skin-renewing-peptide-cream-48g.jpg"
    },
    {
        "pid":  61,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Retinol Night Cream",
        "imageUrl":  "https://thedeconstruct.in/cdn/shop/files/Retinol_cream_0889a824-4d5e-4041-8bbd-92615ea40f28.jpg?v=1769875874\u0026width=1100"
    },
    {
        "pid":  62,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Brightening Night Cream",
        "imageUrl":  "https://encrypted-tbn3.gstatic.com/shopping?q=tbn:ANd9GcSHsuOFAP5oL8LddhMgu2-I0inrKD8cSKgOfXmubobxfa_m0uPXUuDlCtUmcYgl3YCKMhMYvu19VbBVtVGuCqAplUV8GhLKufAm92IaPsoB4t_nmYnZEXdtuQYhtM2QaahiYCHSwQ\u0026usqp=CAc"
    },
    {
        "pid":  63,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Ultra-Hydrating Day Cream",
        "imageUrl":  "https://encrypted-tbn3.gstatic.com/shopping?q=tbn:ANd9GcRQ5LCb7rXYoAoZrNX-qsiXOS6Nkt5c_wjOHUNYHJ0lQ7iUR7RQ0jSa_MmiueaqKJ0fuEjhUzccuzQUwVy_q9Zqg3n9ff1vrE3Dm6X3dT5TMbfH1VjDwvW2\u0026usqp=CAc"
    },
    {
        "pid":  64,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Lightweight Water Cream",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTZpd9HJZ93-ot2thxg9_2nKSaHUzIYPhL9SuryB-phzg\u0026s"
    },
    {
        "pid":  65,
        "category":  "Moisturizers \u0026 Creams",
        "productName":  "Overnight Repair Cream",
        "imageUrl":  "https://encrypted-tbn2.gstatic.com/shopping?q=tbn:ANd9GcQotnfp_V9wtsFdSKWQg0A4uujO8rTd0BbWg_HfofBmMDTxQA9DU1DqENXvIzuMAbDgxqj5LMTYhj3ih_U0OndTPn6sf-EfP6qroCsQTFxjYFkEyjMJVd244g\u0026usqp=CAc"
    },
    {
        "pid":  66,
        "category":  "Sunscreens",
        "productName":  "SPF 50 PA++++ Gel Sunscreen",
        "imageUrl":  "https://m.media-amazon.com/images/I/41jGahkFZZL._SL1080_.jpg"
    },
    {
        "pid":  67,
        "category":  "Sunscreens",
        "productName":  "SPF 50 Lightweight Fluid Sunscreen",
        "imageUrl":  "https://media6.ppl-media.com/tr:h-750,w-750,c-at_max,dpr-2,q-40,f-avif/static/img/product/360686/dot-and-key-vitamin-c-e-super-bright-sunscreen-spf-50-pa-50-g-51_1_display_1784719392_1949d199.jpg"
    },
    {
        "pid":  68,
        "category":  "Sunscreens",
        "productName":  "SPF 50 Matte Sunscreen",
        "imageUrl":  "https://m.media-amazon.com/images/I/61GQjkUvXBL.jpg"
    },
    {
        "pid":  69,
        "category":  "Sunscreens",
        "productName":  "SPF 50 Hydrating Sunscreen",
        "imageUrl":  "https://thedermaco.com/cdn/shop/files/pdp_h_s_hydrating.jpg?v=1758287134\u0026width=990"
    },
    {
        "pid":  70,
        "category":  "Sunscreens",
        "productName":  "SPF 50 Sunscreen with Niacinamide",
        "imageUrl":  "https://encrypted-tbn2.gstatic.com/shopping?q=tbn:ANd9GcQYMgFATOISWMCO1-y8fbMuqL3y2kurfoMk1VEw0QxYrvSRF1wMqA9MDOIaRIBz3TisDL_kRNzyfvFqmnBEQYcatiL3lulme0lIm2FOOaBLnOXy3ByzR37soA\u0026usqp=CAc"
    },
    {
        "pid":  71,
        "category":  "Sunscreens",
        "productName":  "SPF 50 Vitamin C Sunscreen",
        "imageUrl":  "https://encrypted-tbn3.gstatic.com/shopping?q=tbn:ANd9GcRGY9LEl2NdIctxvlxLlc_RcLsSmlj3LZY5hhTQFnTFbt3Orse2NFBrg3Tw_53E7Xp2Skj87a5oNsCuBv6JBD58HceHg0cr2NJFbyKEAf2ZjMgCbUVS0PM-JFZOewaTZpH1f0ekEw\u0026usqp=CAc"
    },
    {
        "pid":  72,
        "category":  "Sunscreens",
        "productName":  "Tinted SPF 50 Sunscreen",
        "imageUrl":  "https://encrypted-tbn2.gstatic.com/shopping?q=tbn:ANd9GcScs_2wPvNU8tS9umvip2bYbFv_1Pgo7jBKIh5b2NJ4ZIMVcypGv7SPbk_s_hM9yHUmgGEiOfQKexuEQKjEyUNDPI94S0lUoSRQ2qBQUvyoQR7ZgMEvQ4jd5JY\u0026usqp=CAc"
    },
    {
        "pid":  73,
        "category":  "Sunscreens",
        "productName":  "Mineral Sunscreen SPF 50",
        "imageUrl":  "https://encrypted-tbn2.gstatic.com/shopping?q=tbn:ANd9GcSXlGanNGHkF5cpF7XqVGE0qI2sD451LC28sQHZocVOftV9A9HWR60ZbxVbTov4UxJLp6ytaXho238qu7FN3B9EMGv-0KDnabbZNiXbnfZLq-MMk0IPYWf0m5b4AmGoThAMmtcbLNXnmQ\u0026usqp=CAc"
    },
    {
        "pid":  74,
        "category":  "Sunscreens",
        "productName":  "Sunscreen Stick SPF 50",
        "imageUrl":  "https://encrypted-tbn2.gstatic.com/shopping?q=tbn:ANd9GcSqZKnYzq_-qFH-KQpqKuB_FrA17QKYoxazbNCwwhG0Cqa9tqaxyRZnAenPm2tzLKUFxXrB0lfynFjLv95wvpElSklz-PP43BWhFyIRKtASJgDqIeKrIKP2eq4xMrsePLH18OargE9okQ\u0026usqp=CAc"
    },
    {
        "pid":  75,
        "category":  "Sunscreens",
        "productName":  "Sunscreen Spray SPF 50",
        "imageUrl":  "https://encrypted-tbn1.gstatic.com/shopping?q=tbn:ANd9GcSxwcwCj5zaDDingESyuKPZZqz1oXUe5bnobNj_qwYKJ4xHIga5rnJ3_LfW-pWBzuGojc4i5yRKdxMxgIvwJ2OZ_Vj3fpdrYnzWeurzfYLXAxFHTRp8AyfhFIj8GunBK_AJxo_SceA\u0026usqp=CAc"
    },
    {
        "pid":  76,
        "category":  "Masks \u0026 Exfoliators",
        "productName":  "Clay Detox Face Mask",
        "imageUrl":  "https://clayco.in/cdn/shop/files/Detoxifying_Matcha_Clay_Mask___50g.jpg?v=1789555751\u0026width=200"
    },
    {
        "pid":  77,
        "category":  "Masks \u0026 Exfoliators",
        "productName":  "Hydrating Sheet Mask",
        "imageUrl":  "https://dr.rashel.in/cdn/shop/files/HyaluronicAcidSheetPO2.jpg?v=1776757275\u0026width=1946"
    },
    {
        "pid":  78,
        "category":  "Masks \u0026 Exfoliators",
        "productName":  "Vitamin C Sheet Mask",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSDfclI4eRP3AiZZ11u-W5pKnWO_No2yOZ33HtLdOtIXg\u0026s=10"
    },
    {
        "pid":  79,
        "category":  "Masks \u0026 Exfoliators",
        "productName":  "Rice Brightening Sheet Mask",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQiTkO0aFsjfbf1uWvvKe_Zp_3R6HNnX9k7uDt-yAaFKQ\u0026s=10"
    },
    {
        "pid":  80,
        "category":  "Masks \u0026 Exfoliators",
        "productName":  "Cica Soothing Sheet Mask",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSACjgx-8JyUJcH-MNBJkrGhcvsaTj9aUVGilI8ryPTEg\u0026s=10"
    },
    {
        "pid":  81,
        "category":  "Masks \u0026 Exfoliators",
        "productName":  "Overnight Hydrating Mask",
        "imageUrl":  "https://encrypted-tbn2.gstatic.com/shopping?q=tbn:ANd9GcQotnfp_V9wtsFdSKWQg0A4uujO8rTd0BbWg_HfofBmMDTxQA9DU1DqENXvIzuMAbDgxqj5LMTYhj3ih_U0OndTPn6sf-EfP6qroCsQTFxjYFkEyjMJVd244g\u0026usqp=CAc"
    },
    {
        "pid":  82,
        "category":  "Masks \u0026 Exfoliators",
        "productName":  "Charcoal Peel-Off Mask",
        "imageUrl":  "https://encrypted-tbn1.gstatic.com/shopping?q=tbn:ANd9GcTOdt3TKqflDEuN9ckkMxtmE1eVqzW2t2MHjUiAknBFokqnWfwnD4ecE5pz9q9qBqeAjiuyjCcCPxK9cVsSwNkAn9WyGbcwUdorARK9bmHMWiL6uIg5_FN_GkD-TJRyJsP9d1fiMg\u0026usqp=CAc"
    },
    {
        "pid":  83,
        "category":  "Masks \u0026 Exfoliators",
        "productName":  "AHA Exfoliating Mask",
        "imageUrl":  "https://encrypted-tbn3.gstatic.com/shopping?q=tbn:ANd9GcSKavBd6Dp-DFkGRtKUP609zhT0sxJAqCVYmnhIR243tL2E9h1mF8Gjf7Pu2TQuy3nUtn_OD1X08wO1e2wKZa5dNt9eW5udhRw_Ncy5zY_qts3XFOo3wQy8HZl9zdV29auzRsJQNFc\u0026usqp=CAc"
    },
    {
        "pid":  84,
        "category":  "Masks \u0026 Exfoliators",
        "productName":  "BHA Exfoliating Mask",
        "imageUrl":  "https://encrypted-tbn2.gstatic.com/shopping?q=tbn:ANd9GcQoSI4fHtFxo-JkqikUrnTbGL0zMKJeROKgbcntBf_PsF2OvxM4HXJ4LT9WjJbOKL8AYwzJLPIjRiGpfidhSqTZMhscdl7wcVoFA1a_67FdNg3BwaDd0owy2A\u0026usqp=CAc"
    },
    {
        "pid":  85,
        "category":  "Masks \u0026 Exfoliators",
        "productName":  "Enzyme Face Scrub",
        "imageUrl":  "https://encrypted-tbn2.gstatic.com/shopping?q=tbn:ANd9GcT1BI4C5Gy4KbAJUzZxY-tkxfWsI2YuqwEzUySt9WTmCHCF4Tjx36IaDk8uLr8L9u9y7UV3F4siPUsn3ySHrmG0hc9z0Ws9sEKCKNsQRWpU52ekuKjcQvdLlmC11oaSWs6EZneTIQ\u0026usqp=CAc"
    },
    {
        "pid":  86,
        "category":  "Eye \u0026 Lip Care",
        "productName":  "Caffeine Under-Eye Cream",
        "imageUrl":  "https://m.media-amazon.com/images/I/51MilTYgBrL._SX679_.jpg"
    },
    {
        "pid":  87,
        "category":  "Eye \u0026 Lip Care",
        "productName":  "Peptide Eye Cream",
        "imageUrl":  "https://encrypted-tbn3.gstatic.com/shopping?q=tbn:ANd9GcS6kepqDMJeuL4eUr6n_kORD19sWT3TsyjcdtM39Djmr-NT2WXtUKIOspSUZXMFxPwb1C6N0-jO9rPfpXUMbI_fI3TeRc4BGEC1QLDtwnIRaIxGamzycYV8bP0\u0026usqp=CAc"
    },
    {
        "pid":  88,
        "category":  "Eye \u0026 Lip Care",
        "productName":  "Under-Eye Hydrogel Patches",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSUZOGFye_Od54rw6_jOM4r3lxdsc8IinnCzznT--kq0g\u0026s=10"
    },
    {
        "pid":  89,
        "category":  "Eye \u0026 Lip Care",
        "productName":  "SPF Lip Balm",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRTio9GJNVdiTludIfHizVn83A_6xDpzQ7vtw-G12r_-Q\u0026s"
    },
    {
        "pid":  90,
        "category":  "Eye \u0026 Lip Care",
        "productName":  "Overnight Lip Mask",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTP-DqY5YsjOXafwynYrKZIwsQrul4pBdIv27yXSyMnmg\u0026s"
    },
    {
        "pid":  91,
        "category":  "Body Skincare",
        "productName":  "Niacinamide Body Lotion",
        "imageUrl":  "https://encrypted-tbn3.gstatic.com/shopping?q=tbn:ANd9GcSbJVxnJJNN5uTWvzqm0sDmoLfewHV9TaxbEvIpjdLXZpCcrVBjGuUplPi-VlkNtMobC3oPfa0IPUYCJMXwX5VLBhjWddJpbHR8PQDt5WzS332UnFJYU5GrWzk9RILKFlca4Ipazqw\u0026usqp=CAc"
    },
    {
        "pid":  92,
        "category":  "Body Skincare",
        "productName":  "AHA Exfoliating Body Lotion",
        "imageUrl":  "https://encrypted-tbn3.gstatic.com/shopping?q=tbn:ANd9GcTZZq8PIPGsHt4nIP7WqvkC6ZbHZprvjMwU1DNu-NLbK5CHsr8nHoFVrvai8Eb2WQGC2sHTb1SsCwgubj7MQUNQdCRFl_MJW02_wQyGSowEPSfpuxfMvBURGi19C2RU3x8SJO2zmSM\u0026usqp=CAc"
    },
    {
        "pid":  93,
        "category":  "Body Skincare",
        "productName":  "Ceramide Body Lotion",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRHTF4lfTVLpC8AWwwlyCc0om_xzwXKYrgnUaehCoP8DQ\u0026s=10"
    },
    {
        "pid":  94,
        "category":  "Body Skincare",
        "productName":  "Vitamin C Body Lotion",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT35dEBe_kp7Z149FYHekA4U_pOcJ5gAg12vaW5UM4AgQ\u0026s=10"
    },
    {
        "pid":  95,
        "category":  "Body Skincare",
        "productName":  "Body Sunscreen SPF 50",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/shopping?q=tbn:ANd9GcRuDAlwAZaT04MMmVFGpYgAk0yxbWXjp-Rf91CqgjgQN4UYcEPjxVQeRi1sZT8LySnwe12lo4qWdJvidFrj8mMT5Y0nA4YOE3VVzn4NyAywVTx5OVJpdHWvc5qYa5Am7CBRIsuG63BCtiQOKLV_\u0026usqp=CAc"
    },
    {
        "pid":  96,
        "category":  "Body Skincare",
        "productName":  "Coffee Body Scrub",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQySSCt4CGtgcxrdqKKNmyrYUDnCMlnT1DEbsj0TOb7pw\u0026s=10"
    },
    {
        "pid":  97,
        "category":  "Body Skincare",
        "productName":  "Sugar Body Scrub",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/shopping?q=tbn:ANd9GcQqE7OvYcFbE9SdKzSlSjjBoOtYmJSDtrRIIyx5rL9HrSQrHfbWOe7c-nRLBGzRP8pbCmCNbpXAl9iOMGggps7NlirbkmfcJFZewkteS-a8RcUZw4zWigzhPqTXuXAbt7jQ9GQGrxRNOf9Q6A\u0026usqp=CAc"
    },
    {
        "pid":  98,
        "category":  "Body Skincare",
        "productName":  "Body Wash with Salicylic Acid",
        "imageUrl":  "https://encrypted-tbn0.gstatic.com/shopping?q=tbn:ANd9GcTI8rFmZy8p15hU4vLQwYFomleHFcIp4yd0uyVDAclJzKtqG_dJkjDmVMDVzSgOoK4BOiAcG2XlCsMBIRcmjMaVU_aPGiNzJWxEWoYhjnxvOzCxTPjBg8N0NiKMjGPA9iB1_9v9-A\u0026usqp=CAc"
    },
    {
        "pid":  99,
        "category":  "Body Skincare",
        "productName":  "Hydrating Body Wash",
        "imageUrl":  "https://encrypted-tbn1.gstatic.com/shopping?q=tbn:ANd9GcQbWVSQnnSmqXgSBMcIZGd8RCIA77qEFsxd0qCmVCiRDZinszfZEG4QS8zkCoeeypdGx1WI2lUyfsxsFt7HAGAUsfioNdui7ictiyUeOlKd26deqjE3-l4EqZ2BNyJMhYJyHSa5rIQ\u0026usqp=CAc"
    },
    {
        "pid":  100,
        "category":  "Body Skincare",
        "productName":  "Hand \u0026 Body Repair Cream",
        "imageUrl":  "https://encrypted-tbn2.gstatic.com/shopping?q=tbn:ANd9GcR3Mi4JEJ8yCgMJJSjz8zv_8cJ_7182IBSgqyCkBlak6aG17tz4tRwYe52NIT2Ug4rnyw10l__jTYg7tkEUV7rIYtehMHTRzXmLDKxgrTaH-LIOXzgXwtlzWoZwJQ279Bp76KoA-Q\u0026usqp=CAc"
    }
];