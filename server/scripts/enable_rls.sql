-- House of Mehrang - Enable Row Level Security (RLS) on all public tables
-- Run this in the Supabase SQL Editor (https://supabase.com/dashboard) or via database migration

ALTER TABLE "public"."User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Address" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Collection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."StockLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."OrderItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Enquiry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."TradeApplication" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Consultation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."ActivityLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."SiteSetting" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."MediaFile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."BlogPost" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."PageContent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."PageVersion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."FAQItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Testimonial" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."TeamMember" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."UrlRedirect" ENABLE ROW LEVEL SECURITY;

-- Allow public read access to published products and site content
CREATE POLICY "Public Read Published Products" ON "public"."Product"
  FOR SELECT USING (status = 'PUBLISHED' AND "deletedAt" IS NULL);

CREATE POLICY "Public Read Collections" ON "public"."Collection"
  FOR SELECT USING ("isHidden" = false);

CREATE POLICY "Public Read Page Content" ON "public"."PageContent"
  FOR SELECT USING (status = 'PUBLISHED');

CREATE POLICY "Public Read Media" ON "public"."MediaFile"
  FOR SELECT USING (true);

CREATE POLICY "Public Read FAQ" ON "public"."FAQItem"
  FOR SELECT USING (true);

CREATE POLICY "Public Read Testimonials" ON "public"."Testimonial"
  FOR SELECT USING (true);

CREATE POLICY "Public Read Team" ON "public"."TeamMember"
  FOR SELECT USING (true);

CREATE POLICY "Public Read Blog Posts" ON "public"."BlogPost"
  FOR SELECT USING (status = 'PUBLISHED');

CREATE POLICY "Public Read Site Settings" ON "public"."SiteSetting"
  FOR SELECT USING (true);
