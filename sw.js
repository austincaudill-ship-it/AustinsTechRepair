/* V176_282_FOOTER_SEO_LINKS_2026_12_30 */
/* V176_280_DISPATCH_DIAGNOSTICS_2026_12_28 */
/* V176_279_NO_CARD_FEE_2026_12_28 */
/* V176_278_DEBIT_NO_SURCHARGE_2026_12_28 */ /* V176_277_JOBS_DROPDOWN_DOUBLE_BIND_2026_12_28 */ /* V176_276_SEO_PRODUCT_PAGES_2026_12_28 */ /* V176_275_COMPETITOR_SERVICES_2026_12_28 */
/* V176_274_MODEL_WARRANTY_GUIDE_2026_12_28 */
/* V176_272_SCAM_CARD_2026_12_27 */
/* V176_245_ON_CALL_NO_HOURS_2026_12_26 */
/* V176_173_INTERNAL_NOTES_REPAIR_LOG_2026_12_21 */
// ATRG service worker — enables Add to Home Screen / app install.
// Network-first for everything: visitors always get the freshest site,
// cache is only a fallback when offline.
// SITE_TURNSTILE_2026_11_02 (staged): cache bumped to atrg-v5 (check-in dropdowns) and kept at atrg-v5 for REPAIR_FLOW_UPDATE_2026_11_05 (shipped live in 6cf016a).
// ATRONE_QR_2026_11_05: bumped to atrg-v6 for the account card / member QR release, and
// /turnstile.js added to the shell so no visitor can be served the
// pre-Turnstile script.js / atr-forms.js from an old cache.
// FEE_SPLIT_2026_11_05: bumped to atrg-v7 for the $15 / $35 visit-fee split.
// QR_FIX_PASS_2026_11_05: bumped to atrg-v8 for the account drop-down,
// no-QR-at-rest card, tap-to-enlarge popup, and Scan In popup fixes.
// QR_FIX_PASS_2_2026_11_05: bumped to atrg-v9 — account overlay retired
// for a page, flat portal-style drop-downs, card QR restored by the
// member's name, and the quick-glance header drop-down.
// CUSTOMER_INBOX_2026_11_05: bumped to atrg-v10 — the Messages inbox
// drop-down on the account page with the unread notification.
// ACCOUNT_FIX_PASS_3_2026_11_06: bumped to atrg-v11 — the header
// account button toggles (tap again to leave the account page), the
// duplicate Schedule a repair row and the card instruction note are
// removed, the voucher strip tap actually reveals the vouchers, the
// account human checks render when their view opens instead of at
// page load inside hidden views, and the footer gains the plain
// Cloudflare line.
// ACCOUNT_FIX_PASS_3_1_2026_11_06: bumped to atrg-v12 — the Messages
// panel's "Send us a message" button no longer dead-ends on an
// account with no repairs: the tap routes straight to Schedule a
// repair instead of only un-hiding a quiet note in place.
// ACCOUNT_FIX_PASS_3_2_2026_11_06: bumped to atrg-v13 — the owner's
// final shape for that button supersedes the v12 routing: it opens a
// composer right in the Messages panel for every customer (general
// messages land in the same public.messages store), and the header
// gains its own cart button with the quick-glance drop-down.
// DISCLAIMER_BRANDS_2026_11_06: bumped to atrg-v14 — the footer
// trademark disclaimer now names every brand used on the site
// (informational use only, no affiliation).
// ACCOUNT_FIX_PASS_3_3_2026_11_06: bumped to atrg-v15 — My Account
// gains its own Cart drop-down row directly before Account
// Settings (replacing the old plain Cart row in that slot), painted
// from the same cart state as the Shop glance and the drawer, and
// the header cart button and its glance pass 3.2 added are REMOVED
// (the owner's final ruling: no separate cart button in the header;
// the cart lives inside My Account). This pass also folds in
// CART_STORAGE_GUARD_2026_11_06: a non-object saved cart or points
// map now self-heals to empty instead of silently blocking adds.
// ACCOUNT_FIX_PASS_3_4_2026_11_06: bumped to atrg-v17 — shop
// tap-to-detail (cards open a product detail view; Add to cart
// lives there), the account page opens with every drop-down
// closed (Repairs no longer starts expanded), wizard estimates
// SUM the selected repairs under "Your estimated repair price",
// and the iPad Pro 12.9-inch wizard row carries its generation
// qualifier.
/* NAV_PUBLISH_MERGE_2026_11_06: nav set hand-merged onto the ATR One
   set (9dd096e); both parents claimed atrg-v18, so the merged cache
   is bumped to atrg-v19. Network-first fetch handler unchanged. */
/* ATRONE_POINTS_TIERS_2026_11_06: bumped to atrg-v18 — ATR One Free/Plus naming, tiered points rates, the centered Free plan block, and the Manage Membership row. */
// NAV_SEARCH_CLEANUP_2026_11_06: bumped to atrg-v18 — nav names
// lose their pill/bubble styling (Apple-style plain text links),
// the Shop name leaves the top nav and the slide-out menu (the
// Shop page itself stays, reachable by search, the footer, and
// the account links), and a site-wide search (pages, repairs &
// prices, shop items) lands in the header.
/* FOOTER_PUBLISH_MERGE_2026_11_06: bumped to atrg-v21 — nine-column footer (Account / For Business / For Organizations), Education / Healthcare / Government audience pages, refreshed Business page, About Leadership section, centered footer bottom strip. */
/* GIFT_CARDS_2026_11_06 (publish merge onto 63635d2): bumped to atrg-v26 — Rewards & Vouchers becomes Rewards & Gift Cards; e-gift cards live in the account (own-cards list, add-a-code claim, Square buy link slot). */
/* VOUCHER_TAP_FIX_2026_11_06: rides atrg-v26 — the voucher strip tap is open-only behind the shared __atrVoucherStripWired flag (no more double-toggle with the safety net), and voucher/gift cards in the panel answer taps with a show-at-the-visit state. */
/* MY_DEVICES_2026_11_06 (publish merge onto the gift-cards merge set): bumped to atrg-v27 — My Devices in the account. */
/* SEARCH_TWO_X_2026_11_06: bumped to atrg-v29 — the search overlay
   gains two X controls: the small in-field X clears (and exits on a
   second tap once empty); a bigger circled X at the far right end of
   the search row closes search outright. */
/* REPAIR_TIMELINE_2026_11_06: bumped to atrg-v30 — the repair
   detail in My Account gains the job timeline (stage states from
   the ticket's real status + its own part rows; no invented data). */
/* THREE_DOORS_2026_11_06: bumped to atrg-v31 — the home page
   gains three intent doors under the hero (Repair It / Set It Up /
   Teach Me) riding the shared booking-form entry wiring. */
/* REPAIR_OR_REPLACE_2026_11_06: bumped to atrg-v32 — the Repair
   or Replace helper page lands (same price book, customer-entered
   replacement cost, one printed rule of thumb; no invented values). */
/* SUPPORT_PACKAGES_2026_11_06: bumped to atrg-v33 — five ready-made
   one-on-one help packages land on the classes page (time quoted
   pure at $25/hr; the $15 visit fee stays a separate line). */
/* HELP_GUIDES_2026_11_06: bumped to atrg-v34 — six free customer
   help guides land on their own page (scams, full storage, Wi-Fi
   dead spots, printers, moving to a new phone, photo backups),
   each ending with the one-on-one offer; script.js and styles.css
   are unchanged. */
/* NAV_DEDUPE_2026_11_07: bumped to atrg-v35 — mobile menu deduped against the bottom bar (menu holds only What We Service, About, ATR One, Reviews). */
/* NAV_STORE_2026_11_07: bumped to atrg-v36 — Store added to the desktop nav and the mobile menu (it had no nav home and repeats no bottom-bar item). */
/* IMAGE_SLIM_2026_11_07: bumped to atrg-v38 — all site images recompressed (22.3 MB to 9.2 MB, same filenames/formats) so the new copies reach every visitor. */
/* BRAND_BUTTON_SHADE_2026_11_08: bumped to atrg-v39 — orange buttons darkened one shade to #D94F2B for readability (owner decision Nov 8, 2026); --brand itself unchanged. */
/* HOMEPAGE_SLIM_2026_11_08: bumped to atrg-v40 — homepage slimmed (repeated one-on-one pitches cut to the carousel + doors, Every device row removed, plain ATR One Free/Plus summary added). */
/* NAV_ONE_ON_ONE_2026_11_08: bumped to atrg-v41 — One-on-One added to desktop nav and mobile menu (after Store); footer Accessibility moved out of Legal into its own column. */
/* CABLING_DOOR_2026_11_08: bumped to atrg-v42 — the Internet Cabling page gets its one door: a service card at the end of the Networking page (it had zero inbound links). */
/* TEAM_OFF_SITE_2026_11_08: public Leadership staff listing removed from the website. */
/* SERVICES_SINGLE_DOOR_2026_11_09: bumped to atrg-v49 — Services single-door release (nav, Services flow, Prices folded in, holiday slide, icon set, tile icons). */
/* LEARNING_SYSTEM_2026_11_09: bumped to atrg-v50 — the site now learns from real completed jobs (service_stats): most-booked repairs rise in a model's booking grid and estimates gain a factual typical-price line. (atrg-v48 was the booking-form escape fix and atrg-v49 the Services single-door release; both published ahead of this one, so the learning layer lands on v50.) */
/* V82_2026_11_10: bumped to atrg-v85 — Virtual One-on-One (ATRG Connect guest page + ATRG Remote portal console), booking flow with Virtual path and Square first-hour pay step, login-speed pass (Turnstile fresh token at submit, passkey groundwork), header cart bag (mobile) + staff Portal gear restyle, account record match fix (find the guest by account first), app-version visibility (guest_app_versions), Google review links to our own g.page link, home feature rows alternate (desktop) and stack picture-first on phones. */
/* V130_2026_11_12: bumped to atrg-v131 — Guest Services + Business Services two pages (approved v129 mockups, fees-on-the-bottom), EIN gate on business scheduling, search carry drives the booking form directly. */
/* V176_23_HOME_ACCORDION_2026_11_22: bump so the v176.23 build (Associate Hub Home folds into tappable sections — Your day open, the other six closed, reset on every return to Home) reaches every visitor and the Guest Hub "App version" line reads v176.23 (it reads the version from this cache name). */
/* V176_22_CONFIRM_LABEL_2026_11_22: bump so the v176.22 build (staff Record Confirm keeps the stored mileage label — an untouched pre-fill is not a hand override) reaches every visitor and the Guest Hub "App version" line reads v176.22 (it reads the version from this cache name). */
/* V176_21_MILEAGE_GATE_FIX_2026_11_22: bump so the v176.21 build (mileage fallback chain + visible failure + drawer re-render) reaches every visitor and the Guest Hub "App version" line reads v176.21 (it reads the version from this cache name). */
/* V176_27_SIGNING_IN_2026_11_22: bump so the v176.27 build (signing-in progress message on the portal sign-in card) reaches every visitor and the Guest Hub "App version" line reads v176.27 (it reads the version from this cache name). */
/* V176_26_SQUARE_FREE_FEES_2026_11_22: bump so the v176.26 build (Square Free fee rates, ATR One fee exemption, Square fees table) reaches every visitor and the Guest Hub "App version" line reads v176.26 (it reads the version from this cache name). */
/* V176_28_FLOOR_REMOVAL_2026_11_22: bump so the v176.28 build ($60 estimate floor removed) reaches every visitor and the Guest Hub "App version" line reads v176.28 (it reads the version from this cache name). */
/* V176_42_NO_HUMAN_CHECKS_2026_11_26: bump so the v176.42 build (Turnstile human check removed from every website guest form; turnstile.js out of the shell) reaches every visitor and the Guest Hub "App version" line reads v176.42 (it reads the version from this cache name). */
const CACHE = "atrg-v176-286 /* V176_286_GUEST_BOOK_EMAIL_ESTIMATE_EXPIRY_2026_12_31 */ /* V176_285_NEW_YEAR_SLIDESHOW_2026_12_31 */ /* V176_283_NEW_YEAR_2027_2026_12_31 */ /* V176_282_FOOTER_SEO_LINKS_2026_12_30 */ /* V176_281_BEFORE_YOU_LET_IT_GO_2026_12_29 */ /* V176_279_NO_CARD_FEE_2026_12_28 */ /* V176_278_DEBIT_NO_SURCHARGE_2026_12_28 */ /* V176_278_DEBIT_NO_SURCHARGE_2026_12_28 */ /* V176_277_JOBS_DROPDOWN_DOUBLE_BIND_2026_12_28 */ /* V176_276_SEO_PRODUCT_PAGES_2026_12_28 */ /* V176_275_COMPETITOR_SERVICES_2026_12_28 */ /* V176_274_MODEL_WARRANTY_GUIDE_2026_12_28 */ /* V176_273_ATR_ONE_YEARLY_CHECKUP_2026_12_27 */ /* V176_271_LEGAL_PRICING_2017_2026_12_26 */ /* V176_270_QUICK_GLANCE_OPEN_ACCOUNT_2026_12_26 */ /* V176_270_QUICK_GLANCE_OPEN_ACCOUNT_2026_12_26 */ /* V176_269_REMOVE_KID_HERO_2026_12_26 */ /* V176_267_SUMMARY_SCROLL_BOX_2026_12_26 */ /* V176_266_ACCOUNT_QUICK_GLANCE_QR_OWNER_2026_12_26 */ /* V176_265_REVIEWS_JESSICA_CENTERED_2026_12_26 */ /* V176_264_HERO_STRETCH_FADE_2026_12_26 */ /* V176_263_ATR_ONE_AUTOFILL_2026_12_26 */ /* V176_262_CENTER_ACCOUNT_BUTTONS_2026_12_26 */ /* V176_261_MY_DEVICES_SERVICE_2026_12_26 */ /* V176_259_DELETE_ASSOCIATES_2026_12_26 */ /* V176_257_ONEONONE_3999_POINTS_DONE_2026_12_26 */ /* V176_256_POINTS_OFF_SHOP_DOORS_2026_12_26 */ /* V176_255_BOTH_MODES_COLOR_SCHEME_2026_12_26 */ /* V176_254_PRICE_BOOK_DROPDOWN_2026_12_26 */ /* V176_253_PRICE_CALCULATOR_2026_12_26 */ /* V176_252_VIRTUAL_CASH_DRAWER_2026_12_26 */ /* V176_251_TECH_BENCH_FEE_MERGE_2026_12_26 */ /* V176_250_ACCESSORIES_SCOPE_2026_12_26 */ /* V176_249_DELETE_SERVICE_MESSAGES_VISIBLE_2026_12_26 */ /* V176_248_SIGNING_TIMEOUT_2026_12_26 */" /* V176_247_SAD_KID_HERO_2026_12_26 */ /* V176_246_BROKE_GIFT_HERO_2026_12_26 */ /* V176_244_SAFE_COPY_FIXES_2026_12_26 */ /* V176_241_SEARCH_REOPEN_COVER_2026_12_26 */ /* V176_240_FOOTER_LINKS_LINE_UP_2026_12_26 */ /* V176_239_STORE_HIDDEN_ATRONE_NAV_2026_12_26 */ /* V176_237_BEFORE_WE_COME_2026_12_26 */ /* V176_236_NAV_SLIDER_ACCOUNT_SEARCH_2026_12_26 */ /* V176_235_VOUCHER_COPY_2026_12_26 */ /* V176_234_INFO_CARDS_NOT_BUTTONS_2026_12_26 */ /* V176_233_FAMILY_INTAKE_2026_12_26 */ /* V176_232_LOGO_GRAY_UNIFORM_2026_12_26 */ /* V176_231_CHRISTMAS_REMOVAL_2026_12_26 */ /* V176_230_SIMPLE_INTAKE_2026_12_24 */ /* V176_229_JOBS_ONE_ENTRY_2026_12_24 */ /* V176_228_UNIFIED_WORK_2026_12_24 */ /* V176_227_SERVICES_RENAME_GROUPED_THUMB_2026_12_24 */ /* V176_226_CLEAN_FILTERING_2026_12_24 */ /* V176_224_DEVELOPER_TOOLS_2026_12_24 */ /* V176_223_BROADCAST_CONFIRM_2026_12_24 */ /* V176_222_SYSTEM_AUDIT_2026_12_24 */ /* V176_221_PORTAL_LOGIN_FIX_2026_12_24 */ /* V176_219_CHRISTMAS_CARD_CORRECTED_2026_12_23 */ /* V176_218_BROADCAST_EMAIL_2026_12_23 */ /* V176_217_CHRISTMAS_CARD_2026_12_23 */ /* V176_215_ASSOC_TILE_IMMEDIATE_2026_12_22 */ /* V176_214_ASSOC_TILE_2026_12_22 */ /* V176_213_ALERTS_STAY_CLEARED_2026_12_22 */ /* V176_212_STATUS_FLOW_2026_12_22 */ /* V176_211_IN_DIAGNOSTICS_ABOVE_READY_2026_12_22 */ /* V176_210_OWNER_SECONDARY_CONTACT_2026_12_22 */ /* V176_209_INVESTOR_STORE_WALKTHROUGH_2026_12_22 */ /* V176_208_CALL_GUEST_NO_NUMBER_2026_12_22 */ /* V176_207_13_INCH_LAPTOP_TOUCH_2026_12_22 */ /* V176_206_TICKET_ROW_SLIDER_2026_12_22 */ /* V176_205_SORT_BY_FILTER_BY_2026_12_22 */ /* V176_204_MY_OPEN_TICKETS_DEVICE_SORT_2026_12_22 */ /* V176_203_NOTIFICATIONS_TOGGLE_2026_12_21 */ /* V176_202_TITLE_CASE_TITLES_2026_12_21 */ /* V176_201_PREFERRED_WINDOW_PLAIN_2026_12_21 */ /* V176_200_EDIT_DETAILS_SCROLL_2026_12_21 */ /* V176_199_BUSINESS_PREVIEW_BACK_TO_SITE_2026_12_21 */ /* V176_198_ATR_ONE_RENAME_2026_12_21 */ /* V176_197_GUEST_DELETE_OWN_MESSAGES_2026_12_21 */ /* V176_196_PERFORMANCE_2026_12_21 */ /* V176_195_ACCOUNT_BLEED_FIX_2026_12_21 */ /* V176_194_FORMS_TIDY_2026_12_21 */ /* V176_193_TIDY_CONSOLIDATION_2026_12_21 */ /* V176_191_TERMS_TRUTH_TRIAGE_QA_2026_12_21 */ /* V176_190_QUICK_GLANCE_EDIT_DETAILS_2026_12_21 */ /* V176_189_REFERENCE_ON_TOP_2026_12_21 */ /* V176_188_START_TIMER_IN_QUICK_ACTION_BUTTONS_2026_12_21 */ /* V176_187_DELETE_IN_QUICK_ACTION_BUTTONS_2026_12_21 */ /* V176_186_CALL_TEXT_PHONE_LINK_2026_12_21 */ /* V176_185_ADD_CHARGE_FIX_2026_12_21 */ /* V176_184_CALL_GUEST_FIX_2026_12_21 */ /* V176_183_QUICK_ACTIONS_PICKED_2026_12_21 */ /* V176_182_QUICK_ACTIONS_UNDER_ALERTS_2026_12_21 */ /* V176_181_TICKET_QUICK_ACTIONS_2026_12_21 */ /* V176_180_TICKET_DETAILS_TOP_2026_12_21 */ /* V176_179_EN_ROUTE_UNDER_PARTS_RECEIVED_2026_12_21 */ /* V176_178_ONE_SLIVER_TOGGLE_2026_12_21 */ /* V176_177_CLEAN_CARD_LABELS_2026_12_21 */ /* V176_176_ACTION_SLIVER_NO_LEGEND_2026_12_21 */ /* V176_175_PARTS_RECEIVED_STATUS_2026_12_21 */ /* V176_174_NO_CALLS_TAB_2026_12_21 */ /* V176_173_INTERNAL_NOTES_REPAIR_LOG_2026_12_21 */ /* V176_172_STATUS_COLORS_2026_12_21 */ /* V176_171_NOTIFICATIONS_ALERTS_WORDING_2026_12_21 */ /* V176_170_ESTIMATE_AWAITING_ACCEPTANCE_2026_12_21 */ /* V176_169_TICKET_DESKTOP_MODAL_2026_12_21 */ /* V176_168_SECOND_CONTACT_UNDER_GUEST_2026_12_21 */ /* V176_167_TICKET_DRAWER_CLEANUP_2026_12_21 */ /* V176_166_NO_WORK_QUEUE_LABEL_2026_12_21 */ /* V176_165_NO_CRM_BUTTON_2026_12_21 */ /* V176_164_HOME_BOXES_HOME_ONLY_2026_12_21 */ /* V176_163_HOME_BOXES_NO_CALLS_BIG_NUMBERS_2026_12_20 */ /* V176_162_HOME_CARDS_TAPPABLE_2026_12_20 */ /* V176_161_INVENTORY_HOME_CARD_2026_12_20 */ /* V176_160_ESTIMATES_HOME_CARD_2026_12_20 */ /* V176_159_CHRISTMAS_CLOSED_2026_12_20 */ /* V176_158_SCROLL_SHIMMER_2026_12_19 */ /* V176_157_CLEAR_NOTIFICATIONS_2026_12_19 */ /* V176_156_SCROLL_GATE_2026_12_18 */ /* V176_155_SIGN_ALL_2026_12_18 */ /* V176_154_PUSH_FINISH_2026_12_18 */; /* V176_152_COOWNER_PHONE_ONLY_2026_12_18 */ /* V176_151_LOGIN_SPEED_2026_12_18 */ /* V176_150_LOGIN_FIX_2026_12_18 */ /* V176_149_PUSH_NOTIFICATIONS_COOWNERS_2026_12_18 */ /* V176_148_HUB_SEPARATION_DOCS_VISUAL_2026_12_18 */ /* V176_147_ESTIMATE_SKIP_PICKING_2026_12_18 */ /* V176_146_CRM_PHASE1_2026_12_15 */ /* V176_145_APP_SCROLL_2026_12_15 */ /* V176_144_MOBILE_WIDTH_2026_12_15 */ /* V176_143_PALETTE_FLOW_2026_12_15 */ /* V176_142_CRM_RESTYLE_2026_12_15 */ /* V176_141_SERVICE_DOCUMENTS_2026_12_15: service document manager, dark View, Download PDF. */ /* V176_140_IPHONE_ORDER_2026_12_15: Price Book + picker iPhone generation order. */ /* V176_136_STAFF_REVIEW_2026_12_14: estimate staff-review gate — received email at submit, staff Confirm emails accept link, guest accepts to Service Queue. */ /* V176_135_ESTIMATE_AUTO_FLOW_2026_12_14: website estimate auto-email retry + honest status, portal resend fallback only. */ /* V176_134_ACCOUNT_TAP_SCROLL_2026_12_14: Account thumb tap no longer focus-scrolls to footer in Safari; glance opens in place, Open my account lands top; Search sheet rides visual viewport, results above keyboard, keyboard dismiss keeps search. V176_133_ASSOC_ENTRY_2026_12_14: Associate Hub entry survives Safari session race. V176_132_MOBILE_HERO_DOCK_2026_12_14: mobile hero/dock fit. V176_131_CONTROLLER_CLEANING_2026_12_13: controller cleaning $29.99 all controllers plus dispatch. */ /* V176_129_THINNER_DOCK_FOOTER_CLEAR_2026_12_13: thinner dock, footer Cloudflare badge clear. */ /* V176_128_GUEST_BUSINESS_SWITCH_2026_12_13: staff Guest/Business switch, footer audience, business pricing gate. */ /* V176_127_FIXED_TOP_ACTIONS_2026_12_13: fixed top estimate + call/text pill on desktop. */ /* V176_126_DESKTOP_DOCK_NAV_2026_12_13: desktop bottom dock nav + hub rows sync. */ /* V176_125_PRICEBOOK_CENTS_2026_12_13: Price Book prices accept cents. */ /* V176_124_PRICEBOOK_CLEAN_2026_12_13: one Book index, search on top. */ /* V176_123_PRICEBOOK_FLIPFLOP_2026_12_13: bump so the Price Book flip-flop reaches every device and the greeting reads v176.123. */; /* V176_122_2026_12_13: price book, footer audience, navy-tan deepening, store device fix. */ /* V176_121_TROPICAL_RESTYLE_2026_12_13: bump so the tropical restyle reaches every visitor and the greeting reads v176.121. */ /* V176_110_ATRONE_FEES_ESTIMATE_CHARGES_2026_12_07: bump so the v176.110 build (verified ATR One fee waiver, estimate lines into charges) reaches every visitor and the Guest Hub "App version" line reads v176.110. */ /* V176_109_ESTIMATES_UNDER_MY_SERVICES_2026_12_07: bump so the v176.109 build (Estimates heading in My Services, email-match estimate linking, authorization on the account) reaches every visitor and the Guest Hub "App version" line reads v176.109. */ /* V176_108_PORTAL_FLOW_PRINT_DELETE_2026_12_06: bump so the v176.108 build (print fix, charge delete, estimate auto-file, service-address-only, iPhone drawer) reaches every visitor and the Guest Hub "App version" line reads v176.108. */ /* V176_107_DROP_OFF_BUTTON_2026_12_05: bump so the v176.107 build (staff Drop Off button) reaches every visitor and the Guest Hub "App version" line reads v176.107. */ /* V176_105_GREETING_2026_12_05: bump so the v176.105 build (hardened documents-nudge dismissal) reaches every visitor and the Guest Hub "App version" line reads v176.105. */ /* V176_100_CHRISTMAS_LOGO_2026_12_04: bump so the Christmas logo build (temporary Christmas badge on logo-duo, app icons, favicons) reaches every visitor and the Guest Hub "App version" line reads v176.100 (it reads the version from this cache name). */ /* V176_76_PASSKEY_ASK_2026_11_29: bump so the v176.76 build (Face ID / Touch ID ask after sign-in) reaches every visitor and the Guest Hub "App version" line reads v176.76 (it reads the version from this cache name). */ /* V176_75_VERSION_2026_11_29: bump so the Guest Hub "App version" line reads v176.75 — the cache name had not been bumped since v176.42, so the greeting kept reading v176.42 on every build since (the line reads the version from this cache name). */ /* V176_25_DROPPED_OFF_2026_11_22: bump so the v176.25 build (estimate "Dropped off" checkbox) reaches every visitor and the Guest Hub "App version" line reads v176.25 (it reads the version from this cache name). */ /* V176_24_PORTAL_BACK_2026_11_22: bump so the v176.24 build (in-portal Back navigation) reaches every visitor and the Guest Hub "App version" line reads v176.24 (it reads the version from this cache name). */ /* V176_20_MILEAGE_2026_11_22: bump so the v176.20 build (mileage calculator in the estimate flow) reaches every visitor and the Guest Hub "App version" line reads v176.20 (it reads the version from this cache name). */ /* V176_19_PASSCODE_GATE_FIX_2026_11_22: bump so the v176.19 build (passcode cover cascade fix + scroll lock + portal.js/portal.css cache-bust) reaches every visitor and the Guest Hub "App version" line reads v176.19 (it reads the version from this cache name). */ /* V176_18_PASSCODE_GATE_2026_11_22: bump so the v176.18 build (passcode gate on Financials, Payroll, and Business Files, plus the passcode setting in Setup) reaches every visitor and the Guest Hub "App version" line reads v176.18 (it reads the version from this cache name). */ /* V176_17_LINKS_MOVE_2026_11_22: bump so the v176.17 build (Links panel deleted; Suppliers/Shippers/Zoho Mail buttons, Guides reference links, Price Book source boxes) reaches every visitor and the Guest Hub "App version" line reads v176.17 (it reads the version from this cache name). */ /* V176_16_DOCS_HOME_PARITY_2026_11_21: bump so the v176.16 build (Business Hub Documents parity — the stale V173 split comment removed from the shared Documents renderer; behavior unchanged since v176.6) reaches every visitor and the Guest Hub "App version" line reads v176.16 (it reads the version from this cache name). */ /* V176_15_SQUARE_FIN_2026_11_21: bump so the v176.15 build (Square button moves out of Links and under Financials, new tab, money-tier gated; Quick Actions Square button stays; rebased onto the v176.14 head) reaches every visitor and the Guest Hub "App version" line reads v176.15 (it reads the version from this cache name). */ /* V176_14_STRESS_TEST_2026_11_20: bump so the v176.14 build (guides search fix, tax figures unified, October revenue counts paid jobs, points ladder corrected, guest-safe Pay errors) reaches every visitor and the Guest Hub "App version" line reads v176.14 (it reads the version from this cache name). */ /* V176_12_DROPDOWN_HUBS_2026_11_20: bump so the v176.12 build (account-dropdown hub rows open their named hub for staff; Preview-as switcher stays out) reaches every visitor and the Guest Hub "App version" line reads v176.12 (it reads the version from this cache name). */ /* V176_11_QA_TIGHTEN_SWITCHER_OUT_2026_11_20: bump so the v176.11 build (Preview-as switcher out, Associate Hub Quick Actions tightened, theme icon + edge-to-edge + guides multi-line gate) reaches every visitor and the Guest Hub "App version" line reads v176.11 (it reads the version from this cache name). */ /* V176_10_DRAWER_STATUS_2026_11_20: bump so the v176.10 drawer build (separated sections, restored statuses, guides gate, ATR One off the ticket) reaches every visitor and the Guest Hub "App version" line reads v176.10 (it reads the version from this cache name). */ /* V176_9_MERGE_2026_11_19: bump so the merged v176.9 build (card-fee pass-through + Financials tax area and Business Files + Search out of Quick Actions) reaches every visitor and the Guest Hub "App version" line reads v176.9 (it reads the version from this cache name). */ /* V176_3_VERSION_2026_11_19: bump so the v176.3 build reaches every visitor and the Guest Hub "App version" line reads v176.3 (it reads the version from this cache name). */ /* V176_1_VERSION_2026_11_19: bump so the v176 build reaches every visitor and the Guest Hub "App version" line reads v176 (it reads the version from this cache name). v176 itself did not change sw.js, so the line still read v174. */ /* V176_HUB_DRAWER_2026_11_19: bump so the v176 build reaches every visitor and the version line reads v176. */ /* V174_STATUS_PAY_HUB_2026_11_18: bump so the v174 build reaches every visitor and the version line reads v174. */ /* V165_ESTIMATE_2026_11_17: New Service Estimate + Estimates list — bump so the new flow reaches every visitor. */ /* V164_GUEST_BUSINESS_2026_11_17: Guest/Business selector + split consent scripts — bump so the new form reaches every visitor. */ /* V163_GUEST_HUB_POLISH_2026_11_17: phone thumb-nav gap fix, guest ticket editing, sign-docs block off the account view, Guest Hub dark-mode parity, Guest Hub Quick Actions parity — bump so the fixed pages reach every visitor. */
const CORE = [
  "/",
  "/index.html",
  "/styles.css?v=176-267",
  "/script.js?v=176-267",
  "/portal-notifications.js?v=176-267",
  "/view-doc.html",
  "/manifest.webmanifest",
  "/images/icon-192.png",
  "/images/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy));
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

/* V176_149_PUSH_NOTIFICATIONS_COOWNERS_2026_12_18: Web Push receive.
   Payload from send-push Edge Function: {title, body, url, tag}.
   Network-first fetch handler above is unchanged. */
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { body: event.data ? event.data.text() : "" }; }
  const title = data.title || "Austin's Tech Repair Group";
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || "Open the Associate Hub for details.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: data.tag || "atrg-alert",
    data: { url: data.url || "/portal.html" }
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/portal.html";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) { if (c.url.indexOf("/portal.html") !== -1 && "focus" in c) return c.focus(); }
      return self.clients.openWindow(url);
    })
  );
});
/* V176_242_INVESTOR_NO_FIGURE_2026_12_26 */
