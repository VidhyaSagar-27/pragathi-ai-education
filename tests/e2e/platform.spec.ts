import { test, expect } from '@playwright/test';

const PG_ENDPOINT = process.env.ISOLATED_PG_ENDPOINT || 'http://127.0.0.1:55432';

test.describe('Pragathi Learnspaces Cross-Browser Verification', () => {
  test('Home page, navigation, responsive layout, and GSC verification file work cleanly', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Pragathi/i);
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('header').getByText('PRAGATHI LEARNSPACES')).toBeVisible();
    await expect(page.locator('header').getByText('PRIVATE LIMITED')).toBeVisible();
    await expect(page.locator('footer')).toContainText('PRAGATHI LEARNSPACES PRIVATE LIMITED');
    await expect(page.locator('main').getByText(/Learn • Explore • Create/i).first()).toBeVisible();
    await expect(page.locator('footer a[href="tel:+919347758057"]')).toBeVisible();
    await expect(page.locator('footer a[href="tel:+919618611522"]')).toBeVisible();
    await expect(page.locator('footer a[href="tel:+916281738986"]')).toBeVisible();
    await expect(page.locator('footer').getByText(/pragathilearnspaces@gmail\.com/i)).toBeVisible();

    // Ensure extracted P symbol image in horizontal header lockup loads cleanly
    const logoLoaded = await page.locator('header img[src="/images/logo-symbol.png"]').first().evaluate((img) => {
      const el = img as HTMLImageElement;
      return el.complete && el.naturalWidth >= 400 && el.naturalHeight >= 400;
    });
    expect(logoLoaded).toBeTruthy();

    // Ensure corporate hero & 4 divisions render cleanly without fake statistics or old branding
    await expect(
      page.getByRole('heading', { name: /Empowering Education\. Enabling Technology\. Driving Innovation\./i })
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /Explore Our Services/i }).first()).toBeVisible();
    await expect(page.getByText(/Education & Training/i).first()).toBeVisible();
    await expect(page.getByText(/Software & Technology/i).first()).toBeVisible();
    await expect(page.getByText(/Digital & Creative Services/i).first()).toBeVisible();
    await expect(page.getByText(/Research & Innovation/i).first()).toBeVisible();
    await expect(page.getByText(/The People Behind Pragathi Learnspaces/i)).toBeVisible();

    // Ensure zero old placeholder emails or unapproved availability tags on homepage
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toContain('hello.pragathiai@gmail.com');
    expect(bodyText).not.toContain('Coming Soon');
    expect(bodyText).not.toContain('Under Development');

    // Verify all favicon and PWA app icon assets resolve cleanly
    for (const asset of [
      '/favicon.ico',
      '/favicon-16x16.png',
      '/favicon-32x32.png',
      '/favicon-48x48.png',
      '/apple-touch-icon.png',
      '/icon-192x192.png',
      '/icon-512x512.png',
      '/icon-maskable-512x512.png',
      '/manifest.webmanifest',
      '/images/logo-symbol.png',
      '/images/logo-symbol-dark.png',
    ]) {
      const assetRes = await request.get(asset);
      expect(assetRes.status(), `Failed loading asset ${asset}`).toBe(200);
    }

    // Ensure no horizontal overflow across desktop/tablet/mobile viewports
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
    });
    expect(overflow).toBeFalsy();

    // Verify Google Search Console HTML file resolves cleanly with 200
    const gsc = await request.get('/google3f97060b3b886551.html');
    expect(gsc.status()).toBe(200);
    expect((await gsc.text()).trim()).toBe('google-site-verification: google3f97060b3b886551.html');

    // Footer includes public Privacy Policy and Terms of Service links
    await expect(page.locator('footer a[href="/privacy-policy"]')).toBeVisible();
    await expect(page.locator('footer a[href="/terms-of-service"]')).toBeVisible();

    // Sitemap includes legal pages
    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapText = await sitemapRes.text();
    expect(sitemapText).toContain('/privacy-policy');
    expect(sitemapText).toContain('/terms-of-service');
  });

  test('Public Privacy Policy and Terms of Service pages render publicly with TOC, links, and zero overflow', async ({
    page,
    request,
  }) => {
    for (const check of [
      { path: '/privacy-policy', title: 'Privacy Policy | Pragathi Learnspaces', marker: 'Google OAuth and Gmail API Integration' },
      { path: '/terms-of-service', title: 'Terms of Service | Pragathi Learnspaces', marker: 'Certificates and Recognition' },
    ]) {
      const res = await request.get(check.path);
      expect(res.status()).toBe(200);

      await page.goto(check.path);
      await expect(page).toHaveTitle(check.title);
      await expect(page.getByText(check.marker).first()).toBeVisible();
      await expect(page.getByText('U85211AP2026PTC129506').first()).toBeVisible();
      await expect(page.getByRole('button', { name: /Back to Home/i })).toBeVisible();

      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
      });
      expect(overflow).toBeFalsy();
    }
  });

  test('About and Contact pages show verified corporate identity, directors, journey, and breadcrumbs', async ({
    page,
  }) => {
    await page.goto('/about');
    await expect(page.getByText(/U85211AP2026PTC129506/).first()).toBeVisible();
    await expect(page.getByText(/CHAVATI VIDHYA SAGAR/).first()).toBeVisible();
    await expect(page.getByText(/MAASIREDDY BHANUPRAKASH REDDY/).first()).toBeVisible();
    await expect(page.getByText(/14 August 2026/).first()).toBeVisible();
    await expect(page.getByText(/16 October 2026/).first()).toBeVisible();
    await expect(page.getByText(/17 November 2026/).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Back/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Home', exact: true }).first()).toBeVisible();

    await page.goto('/contact');
    await expect(page.locator('main a[href="tel:+919347758057"]').first()).toBeVisible();
    await expect(page.locator('main a[href="tel:+919618611522"]').first()).toBeVisible();
    await expect(page.locator('main a[href="tel:+916281738986"]').first()).toBeVisible();
    await expect(page.locator('main').getByText(/pragathilearnspaces@gmail\.com/).first()).toBeVisible();
    await expect(page.locator('main').getByText(/18-3415, Railway Station Road, Mudigubba/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Back/i }).first()).toBeVisible();
  });

  test('Unapproved public portals (/courses, /projects, /internships) show clean empty states and Back/Home nav without overflow', async ({
    page,
  }) => {
    await page.goto('/courses');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText(/No Online Courses Published Yet/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: /Back/i })).toBeVisible();

    await page.goto('/projects');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText(/No Published Student Projects Yet/i)).toBeVisible();

    await page.goto('/internships');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText(/No Published Vacancies Currently Listed/i)).toBeVisible();
    await expect(page.locator('button:has-text("Submit Career Application")')).toHaveCount(0);

    for (const route of ['/services', '/services/education-training', '/services/software-technology/website-development', '/courses', '/projects', '/internships', '/curriculum', '/partnerships', '/about', '/contact']) {
      await page.goto(route);
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
      });
      expect(overflow, `Overflow detected on ${route}`).toBeFalsy();
    }
  });

  test('Services directory, division pages, individual service pages, and enquiry form work end-to-end', async ({
    page,
  }) => {
    await page.goto('/services');
    await expect(page.getByRole('heading', { name: /Our Services & Solutions/i })).toBeVisible();
    await expect(page.getByText(/AI & Emerging Technologies/i).first()).toBeVisible();
    await expect(page.getByText(/Technology Innovation Projects/i).first()).toBeVisible();

    await page.goto('/services/education-training/ai-emerging-technologies');
    await expect(page.getByRole('heading', { name: 'AI & Emerging Technologies', exact: true })).toBeVisible();
    await expect(page.getByText(/What This Service Involves/i)).toBeVisible();
    await expect(page.getByText(/Focus Areas & Applications/i)).toBeVisible();
    await expect(page.getByText(/Intended Audience/i)).toBeVisible();

    const serviceBody = await page.locator('body').innerText();
    expect(serviceBody).not.toContain('Coming Soon');
    expect(serviceBody).not.toContain('Not Available');

    await page.getByPlaceholder('Your full name').fill('E2E Service Visitor');
    await page.getByPlaceholder('+91 XXXXX XXXXX').fill('+91 9876543210');
    await page.getByPlaceholder('name@example.com').fill('e2e.service@example.com');
    await page.getByPlaceholder(/Please describe your requirements/i).fill('Looking to discuss AI & Emerging Technologies workshops.');
    await page.locator('form input[type="checkbox"]').last().check();
    await page.locator('form button[type="submit"]').click();

    await expect(
      page.getByText(/Thank you for your interest in Pragathi Learnspaces\. We have received your enquiry\./i)
    ).toBeVisible();
  });

  test('Public Certificate Verification workflow preserves existing lookup', async ({ page, request }) => {
    const pgRes = await request.post(PG_ENDPOINT, {
      data: { query: 'SELECT data FROM app_database WHERE id = 1', params: [] },
    });
    const pgJson = await pgRes.json();
    const cert = pgJson.rows[0].data.certificates[0];

    await page.goto('/verify-certificate');
    const input = page.locator('input').first();
    await input.fill(cert.certificateNumber);
    await page.locator('button[type="submit"]').click();
    await expect(page.getByText(cert.studentName)).toBeVisible();
  });

  test('Login Portal role tabs, protected route redirection, and Email OTP recovery modal UI work cleanly', async ({
    page,
  }) => {
    // Unauthenticated navigation to /admin redirects to /login
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login/);

    // Switch role tabs cleanly
    await page.getByRole('button', { name: 'Instructor' }).click();
    await expect(page.getByPlaceholder('Faculty email or mobile number')).toBeVisible();
    await page.getByRole('button', { name: 'Admin' }).click();
    await expect(page.getByPlaceholder('Administrator email or mobile')).toBeVisible();

    // Open Forgot Password -> Email OTP Reset & Guardian Helpdesk tabs
    await page.getByRole('button', { name: /Forgot Password or User ID/i }).click();
    await expect(page.getByRole('button', { name: 'Email OTP Reset' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Guardian \/ Admin Assist/i })).toBeVisible();

    await page.getByRole('button', { name: /Guardian \/ Admin Assist/i }).click();
    await expect(page.getByText(/Submit Request to Admin/i)).toBeVisible();
  });

  test('Open Learner and Parent Create Account navigation and verification forms work cleanly', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('button', { name: /Open Learner Track/i }).click();
    const createLearnerLink = page.getByRole('link', { name: /Create Learner Account/i });
    await expect(createLearnerLink).toBeVisible();
    await expect(createLearnerLink).toHaveAttribute('href', '/register?tab=signup&role=learner');

    await page.getByRole('button', { name: /Parent \/ Guardian Portal/i }).click();
    const createParentLink = page.getByRole('link', { name: /Create Parent Account/i });
    await expect(createParentLink).toBeVisible();
    await expect(createParentLink).toHaveAttribute('href', '/register?tab=signup&role=parent');
    await createParentLink.click();

    await expect(page).toHaveURL(/\/register\?tab=signup&role=parent/);
    await expect(page.getByText(/Step 1: Verify Enrolled Pragathi Student Record/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Verify Student & Send Email Code/i })).toBeVisible();

    const parentOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
    });
    expect(parentOverflow).toBeFalsy();
  });

  test('Public Register Status Lookup & Self-Service Email OTP Signup Tab work cleanly', async ({ page }) => {
    await page.goto('/register?tab=status');
    await expect(page.getByPlaceholder(/REG-2026-0001/i)).toBeVisible();

    await page.getByRole('button', { name: /Create Account \(OTP\)/i }).click();
    await expect(page.getByText(/Create Your Pragathi Learnspaces Account/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Send Email Verification Code/i })).toBeVisible();
    await expect(page.locator('form input[type="checkbox"]')).toHaveCount(2);
    expect(await page.locator('form input[type="checkbox"]').nth(1).isChecked()).toBe(false);

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
    });
    expect(overflow).toBeFalsy();
  });

  test('Student Roll Number login authenticates cleanly and opens personalized Student Portal dashboard', async ({
    page,
  }) => {
    const studentCred = process.env.E2E_TEST_STUDENT_CRED || '';
    expect(studentCred.length).toBeGreaterThan(8);
    await page.goto('/login?role=STUDENT');
    await page.locator('#login-identifier-student').fill('PRG9902');
    await page.locator('#login-password-student').fill(studentCred);
    await page.getByRole('button', { name: /Sign In as STUDENT/i }).click();
    await expect(page).toHaveURL(/\/student/);
    await expect(page.getByText(/Security Student B|Student Portal|Modules/i).first()).toBeVisible();
    await expect(page.getByText(/Recommended Next Step/i)).toBeVisible();
  });
});
