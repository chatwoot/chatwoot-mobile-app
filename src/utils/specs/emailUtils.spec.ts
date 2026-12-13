/**
 * @jest-environment jsdom
 */
import { Message } from '@/types';
import {
  buildEmailHTML,
  buildEmailPreviewScript,
  buildEmailScript,
  getEmailHtml,
  openEmailLink,
  shouldLoadEmailRequest,
  splitQuotedText,
} from '@/utils/emailUtils';
import { openURL } from '@/utils/urlUtils';

jest.mock('@/utils/urlUtils', () => ({
  openURL: jest.fn(),
}));

describe('#splitQuotedText', () => {
  it('returns text without quotes as the reply', () => {
    expect(splitQuotedText('Hi Michela,\n\nThanks for the update.')).toEqual({
      reply: 'Hi Michela,\n\nThanks for the update.',
      quoted: '',
    });
  });

  it('splits at a quoted attribution line', () => {
    const text =
      'Hi Michela,\n\nBest,\nAakash\n\n> On Fri, Nov 20, 2026 Björn wrote:\n>\n> Hi Aakash,';

    expect(splitQuotedText(text)).toEqual({
      reply: 'Hi Michela,\n\nBest,\nAakash',
      quoted: '> On Fri, Nov 20, 2026 Björn wrote:\n>\n> Hi Aakash,',
    });
  });

  it('keeps an unquoted attribution line the agent wrote', () => {
    const text =
      'Sounds good.\n\nOn Monday Sam wrote:\n> We can ship on the 30th\n\nThat date holds.';

    expect(splitQuotedText(text)).toEqual({ reply: text, quoted: '' });
  });

  it('keeps the reply whole when the reply box appended no thread', () => {
    const text = 'Hi Pat,\n\n> On Mon, Sam wrote:\n> We can ship on the 30th';

    expect(splitQuotedText(text, false)).toEqual({ reply: text, quoted: '' });
  });

  it('splits only the trailing thread after an earlier attribution', () => {
    const text =
      'Hi Pat,\n\nOn Monday Sam wrote:\nwe can ship on the 30th.\n\n> On Mon, Pat wrote:\n> When do you ship?';

    expect(splitQuotedText(text, true)).toEqual({
      reply: 'Hi Pat,\n\nOn Monday Sam wrote:\nwe can ship on the 30th.',
      quoted: '> On Mon, Pat wrote:\n> When do you ship?',
    });
  });

  it('keeps text that is only a quote whole', () => {
    const text = '\n> On Mon, Sam wrote:\n> Only quoted content';

    expect(splitQuotedText(text)).toEqual({ reply: text, quoted: '' });
  });

  it('keeps inline quotes that are answered below them', () => {
    const text =
      'Hi Björn,\n\n> Is there any update on CW-8220?\n\nNot yet.\n\n> Which agent does Copilot use?\n\nThe first one.';

    expect(splitQuotedText(text)).toEqual({ reply: text, quoted: '' });
  });

  it('splits at the thread after inline answers', () => {
    const text = 'Hi Björn,\n\n> Any update?\n\nNot yet.\n\n> On Mon, Björn wrote:\n> Any update?';

    expect(splitQuotedText(text)).toEqual({
      reply: 'Hi Björn,\n\n> Any update?\n\nNot yet.',
      quoted: '> On Mon, Björn wrote:\n> Any update?',
    });
  });

  it('keeps a trailing quote without an attribution', () => {
    const text = 'Sounds good.\n\n> earlier line one\n>\n> earlier line two';

    expect(splitQuotedText(text)).toEqual({ reply: text, quoted: '' });
  });
});

const runPreviewScript = (html: string) => {
  document.body.innerHTML = html;
  new Function(buildEmailPreviewScript('View full email'))();
  return {
    hiddenText: Array.from(document.querySelectorAll('.cw-quote'))
      .map(node => node.textContent)
      .join(' '),
    hasLink: !!document.querySelector('.cw-full-email-link'),
  };
};

const gmailForward = (forwardedBody: string) => `
  <div dir="ltr">Please see the thread below.</div>
  <br>
  <div class="gmail_quote gmail_quote_container">
    <div dir="ltr" class="gmail_attr">---------- Forwarded message ---------<br>
      From: Sam Patel &lt;sam@acme.test&gt;<br>Date: Mon, 2 Mar 2026<br>Subject: Delivery</div>
    <br><br>
    ${forwardedBody}
  </div>`;

describe('#buildEmailPreviewScript', () => {
  it('hides the quoted thread of a reply', () => {
    const { hiddenText, hasLink } = runPreviewScript(`
      <div dir="ltr">Thanks, that works.</div>
      <div class="gmail_quote gmail_quote_container">
        <div class="gmail_attr">On Mon, 2 Mar 2026 Sam Patel wrote:</div>
        <blockquote class="gmail_quote">We can deliver on 10 March.</blockquote>
      </div>`);

    expect(hasLink).toBe(true);
    expect(hiddenText).toContain('We can deliver on 10 March.');
  });

  it('keeps a forwarded email with a nested reply thread visible', () => {
    const { hiddenText, hasLink } = runPreviewScript(
      gmailForward(`
        <div dir="ltr">Could you confirm the date?</div>
        <div class="gmail_quote gmail_quote_container">
          <div class="gmail_attr">On Sun, 1 Mar 2026 Lena Fischer wrote:</div>
          <blockquote class="gmail_quote">Please share the schedule.</blockquote>
        </div>`),
    );

    expect(hasLink).toBe(false);
    expect(hiddenText).toBe('');
  });

  it('keeps a forwarded email with an Outlook header block visible', () => {
    const { hiddenText, hasLink } = runPreviewScript(
      gmailForward(`
        <div dir="ltr">Could you confirm the date?</div>
        <div>From: Lena Fischer<br>Sent: Sunday, 1 March 2026<br>Subject: Schedule</div>
        <div>Please share the schedule.</div>`),
    );

    expect(hasLink).toBe(false);
    expect(hiddenText).toBe('');
  });

  it('keeps a plain-text reply written below the quote', () => {
    const { hasLink } = runPreviewScript(
      'Hi Sam,<br><br>On Mon, 2 Mar 2026 Sam Patel wrote:<br>&gt; Can we ship Monday?<br><br>Please wait until Friday',
    );

    expect(hasLink).toBe(false);
  });

  it('keeps a reply below the quote in a plain-text email with addresses', () => {
    const message = {
      contentAttributes: {
        email: {
          textContent: {
            full: 'Hi Sam,\n\nOn Mon, 2 Mar 2026, Sam <sam@acme.test> wrote:\n> Can we ship Monday?\n\nPlease wait until Friday',
          },
        },
      },
    } as Message;
    const { hasLink } = runPreviewScript(getEmailHtml(message));

    expect(hasLink).toBe(false);
    expect(document.body.textContent).toContain('Sam <sam@acme.test> wrote:');
  });

  it('keeps a reply written below an attributed quote', () => {
    const { hasLink } = runPreviewScript(`
      <div>Hi Sam,</div>
      <div>On Mon, 2 Mar 2026 Sam Patel wrote:</div>
      <blockquote>Can we ship Monday?</blockquote>
      <div>Please wait until Friday</div>`);

    expect(hasLink).toBe(false);
  });

  it('keeps a reply written below a Gmail quote', () => {
    const { hasLink } = runPreviewScript(`
      <div dir="ltr">Hi Sam,</div>
      <div class="gmail_quote gmail_quote_container">
        <div class="gmail_attr">On Mon, 2 Mar 2026 Sam Patel wrote:</div>
        <blockquote class="gmail_quote">Can we ship Monday?</blockquote>
      </div>
      <div>Please wait until Friday</div>`);

    expect(hasLink).toBe(false);
  });

  it('hides a plain-text thread that ends the email', () => {
    const { hiddenText, hasLink } = runPreviewScript(
      'Please wait until Friday<br><br>On Mon, 2 Mar 2026 Sam Patel wrote:<br>&gt; Can we ship Monday?',
    );

    expect(hasLink).toBe(true);
    expect(hiddenText).toContain('Can we ship Monday?');
  });

  it('hides an Outlook thread below its header', () => {
    const { hiddenText, hasLink } = runPreviewScript(`
      <div>Thanks, that works.</div>
      <div id="appendonsend"></div>
      <hr>
      <div id="divRplyFwdMsg">From: Sam Patel<br>Sent: Monday, 2 March 2026</div>
      <div>We can deliver on 10 March.</div>`);

    expect(hasLink).toBe(true);
    expect(hiddenText).toContain('We can deliver on 10 March.');
  });

  it('keeps an Apple Mail forward visible', () => {
    const { hiddenText, hasLink } = runPreviewScript(`
      <div>FYI, see below.</div>
      <div><br><blockquote type="cite">
        <div>Begin forwarded message:</div><br>
        <div><b>From: </b>Pat &lt;pat@acme.test&gt;</div>
        <div><b>Subject: </b>Invoice</div>
        <div><b>Date: </b>2 March 2026</div>
        <br><div>The invoice total is 450 USD.</div>
      </blockquote></div>`);

    expect(hasLink).toBe(false);
    expect(hiddenText).toBe('');
  });
});

describe('#buildEmailScript', () => {
  const postMessage = jest.fn();

  beforeEach(() => {
    postMessage.mockClear();
    Reflect.deleteProperty(window, 'cwEmailSetupDone');
    Object.assign(window, { ReactNativeWebView: { postMessage } });
  });

  const bodyChildTags = () => Array.from(document.body.children).map(child => child.tagName);

  it('hides a plain-text quote before sizing the email', () => {
    document.body.innerHTML =
      'Please wait until Friday<br><br>&gt; Can we ship Monday?<br>&gt; Sam';
    new Function(buildEmailScript(buildEmailPreviewScript('View full email')))();

    expect(document.querySelector('.cw-full-email-link')?.parentElement).toBe(document.body);
    expect(document.querySelector('.cw-quote')?.parentElement).toBe(document.body);
    expect(document.querySelector('.cw-quote')?.textContent).toContain('Can we ship Monday?');
    expect(postMessage).toHaveBeenCalled();
  });

  it('sizes the email without moving its elements out of the body', () => {
    document.body.innerHTML = '<table><tr><td>Hi</td></tr></table><div>Thanks</div>';
    new Function(buildEmailScript())();

    expect(bodyChildTags()).toEqual(['TABLE', 'DIV']);
    expect(document.querySelector('body > table')).not.toBeNull();
    expect(document.body.style.display).toBe('flow-root');
    expect(postMessage).toHaveBeenCalled();
  });

  it('sizes the email by its content when the email sets a full-height body', () => {
    document.body.innerHTML = '<p>Hi</p>';
    new Function(buildEmailScript())();

    expect(document.body.style.getPropertyValue('height')).toBe('auto');
    expect(document.body.style.getPropertyPriority('height')).toBe('important');
  });

  it('sizes the email when it contains elements named like the setup flag', () => {
    document.body.innerHTML =
      '<img name="cwEmailSetupDone" src="https://example.com/a.png"><a id="cwEmailSetupDone">x</a><p>Hi</p>';
    new Function(buildEmailScript())();

    expect(bodyChildTags()).toEqual(['IMG', 'A', 'P']);
    expect(postMessage).toHaveBeenCalled();
  });

  it('runs the setup once when the script is injected twice', () => {
    document.body.innerHTML =
      'Please wait until Friday<br><br>&gt; Can we ship Monday?<br>&gt; Sam';
    const script = buildEmailScript(buildEmailPreviewScript('View full email'));
    new Function(script)();
    postMessage.mockClear();
    new Function(script)();

    expect(document.querySelectorAll('.cw-full-email-link')).toHaveLength(1);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('still sizes the email when the preview script fails', () => {
    document.body.innerHTML = '<p>Hi</p>';
    new Function(buildEmailScript('throw new Error("preview");'))();

    expect(bodyChildTags()).toEqual(['P']);
    expect(postMessage).toHaveBeenCalled();
  });
});

const policyOf = (html: string) =>
  html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';

describe('buildEmailHTML', () => {
  it('removes refresh meta tags from the email', () => {
    const content =
      '<html><head><meta http-equiv="refresh" content="0;url=https://example.com"><META HTTP-EQUIV=Refresh CONTENT="1; URL=tel:123"><meta charset="utf-8"></head><body>Hi</body></html>';
    const html = buildEmailHTML(content, '');

    expect(html).not.toMatch(/refresh/i);
    expect(html).toContain('<meta charset="utf-8">');
  });

  it('neutralises meta tags in content that keeps forming new ones', () => {
    const nested =
      '<me<me<me<meta http-equiv=x>ta http-equiv=x>ta http-equiv=x>ta http-equiv=refresh content="0;url=https://example.com">';
    const html = buildEmailHTML(`<html><head>${nested}</head><body>Hi</body></html>`, '');

    expect(html).not.toMatch(/<meta[^>]*refresh/i);
  });

  it('removes refresh meta tags with encoded values', () => {
    const content =
      '<html><head><meta http-equiv="&#114;efresh" content="0;url=https://example.com"></head><body>Hi</body></html>';

    expect(buildEmailHTML(content, '')).not.toContain('url=https://example.com');
  });

  it('removes a refresh meta tag with a quoted > before http-equiv', () => {
    const content =
      '<meta name="x>y" http-equiv="refresh" content="0;url=https://example.com"><p>Hi</p>';
    const html = buildEmailHTML(content, '');

    expect(html).not.toMatch(/refresh|example\.com/i);
    expect(html).toContain('<p>Hi</p>');
  });

  it('removes a refresh meta tag with single-quoted values', () => {
    const content =
      "<meta name='x>y' http-equiv='refresh' content='0;url=https://example.com'><p>Hi</p>";
    const html = buildEmailHTML(content, '');

    expect(html).not.toMatch(/refresh|example\.com/i);
    expect(html).toContain('<p>Hi</p>');
  });

  it('removes a refresh meta tag with unquoted values', () => {
    const content = '<meta content=0;url=https://example.com name=x"y http-equiv=refresh><p>Hi</p>';
    const html = buildEmailHTML(content, '');

    expect(html).not.toMatch(/refresh|example\.com/i);
    expect(html).toContain('<p>Hi</p>');
  });

  it('removes a refresh meta tag that only forms after another is removed', () => {
    const content =
      '<me<meta http-equiv=x>ta http-equiv=refresh content=0;url=https://example.com><p>Hi</p>';
    const html = buildEmailHTML(content, '');

    expect(html).not.toMatch(/refresh|example\.com/i);
    expect(html).toContain('<p>Hi</p>');
  });

  it('removes an unclosed refresh meta tag at the end of the email', () => {
    const content = '<p>Hi</p><meta http-equiv=refresh content="0;url=https://example.com';
    const html = buildEmailHTML(content, '');

    expect(html).not.toMatch(/refresh|example\.com/i);
    expect(html).toContain('<p>Hi</p><meta name="viewport"');
  });

  it('keeps meta tags without http-equiv', () => {
    const content = '<meta charset="utf-8"><meta name="description" content="a > b"><p>Hi</p>';
    const html = buildEmailHTML(content, '');

    expect(html).toContain(
      '<meta charset="utf-8"><meta name="description" content="a > b"><p>Hi</p>',
    );
  });

  it('starts the document with a policy that blocks scripts, plugins, frames and forms', () => {
    const html = buildEmailHTML('<p>Hello</p>', '');
    const policy = policyOf(html);

    expect(html.startsWith('<meta http-equiv="Content-Security-Policy"')).toBe(true);
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("script-src 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-src 'none'");
    expect(policy).toContain("base-uri 'none'");
    expect(policy).toContain("form-action 'none'");
  });

  it('keeps remote images, stylesheets and fonts', () => {
    const policy = policyOf(buildEmailHTML('<p>Hello</p>', ''));

    expect(policy).toContain('img-src http: https: data: cid:');
    expect(policy).toContain("style-src 'unsafe-inline' http: https: data:");
    expect(policy).toContain('font-src http: https: data:');
  });

  it('places the policy before the email content', () => {
    const content = '<html><head><style>p{}</style></head><body><p>Hello</p></body></html>';
    const html = buildEmailHTML(content, '');

    expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf(content));
  });

  it('places the app styles after the email styles', () => {
    const content =
      '<html><head><style>img { max-width: none !important; }</style></head><body>Hi</body></html>';
    const appStyle =
      '<style>body { margin: 0; padding: 0; }img { max-width: 100% !important; }</style>';
    const html = buildEmailHTML(content, 'img { max-width: 100% !important; }');

    expect(html.endsWith(appStyle)).toBe(true);
    expect(html.lastIndexOf(appStyle)).toBeGreaterThan(html.indexOf('max-width: none'));
  });

  it('places the app viewport after the email viewport', () => {
    const emailViewport = '<meta name="viewport" content="width=600">';
    const appViewport = '<meta name="viewport" content="width=device-width, user-scalable=no">';
    const html = buildEmailHTML(`<html><head>${emailViewport}</head><body>Hi</body></html>`, '');

    expect(html.lastIndexOf(appViewport)).toBeGreaterThan(html.indexOf(emailViewport));
  });

  it('uses the given viewport', () => {
    const html = buildEmailHTML('<p>Hi</p>', '', 'width=device-width, initial-scale=1');

    expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
    expect(html).not.toContain('user-scalable=no');
  });

  it('keeps a leading doctype ahead of the policy', () => {
    const html = buildEmailHTML('<!DOCTYPE html><html><body>Hi</body></html>', '');

    expect(html.startsWith('<!DOCTYPE html><meta http-equiv="Content-Security-Policy"')).toBe(true);
    expect(html).toContain('<html><body>Hi</body></html>');
  });

  it('keeps leading comments and the doctype ahead of the policy', () => {
    const html = buildEmailHTML(
      '<!-- template -->\n<!DOCTYPE html><html><body>Hi</body></html>',
      '',
    );

    expect(
      html.startsWith(
        '<!-- template -->\n<!DOCTYPE html><meta http-equiv="Content-Security-Policy"',
      ),
    ).toBe(true);
  });

  it.each(['<!--><p>Hi</p>--><!DOCTYPE html>', '<!-- a --!><p>Hi</p>--><!DOCTYPE html>'])(
    'starts with the policy when a leading comment closes early in %s',
    content => {
      const html = buildEmailHTML(content, '');

      expect(html.startsWith('<meta http-equiv="Content-Security-Policy"')).toBe(true);
    },
  );

  it('ignores a doctype that is not at the start', () => {
    const html = buildEmailHTML('<p>Hi</p><!DOCTYPE html>', '');

    expect(html.startsWith('<meta http-equiv="Content-Security-Policy"')).toBe(true);
  });
});

describe('openEmailLink', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(['https://chatwoot.com', 'http://chatwoot.com', 'mailto:hi@chatwoot.com', 'tel:12345'])(
    'opens %s',
    url => {
      openEmailLink(url);

      expect(openURL).toHaveBeenCalledWith({ URL: url });
    },
  );

  it.each([
    'javascript:alert(1)',
    'data:text/html,<p>hi</p>',
    'file:///etc/hosts',
    'intent://scan#Intent;scheme=zxing;end',
    'about:blank',
  ])('ignores %s', url => {
    openEmailLink(url);

    expect(openURL).not.toHaveBeenCalled();
  });
});

describe('shouldLoadEmailRequest', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(['about:blank', 'about:blank#section'])('loads %s in place', url => {
    expect(shouldLoadEmailRequest({ url, isTopFrame: true })).toBe(true);
    expect(openURL).not.toHaveBeenCalled();
  });

  it('opens a link outside the bubble instead of navigating', () => {
    expect(shouldLoadEmailRequest({ url: 'https://chatwoot.com', isTopFrame: true })).toBe(false);
    expect(openURL).toHaveBeenCalledWith({ URL: 'https://chatwoot.com' });
  });

  it('blocks other schemes without opening them', () => {
    expect(shouldLoadEmailRequest({ url: 'javascript:alert(1)', isTopFrame: true })).toBe(false);
    expect(shouldLoadEmailRequest({ url: 'about:srcdoc', isTopFrame: true })).toBe(false);
    expect(openURL).not.toHaveBeenCalled();
  });

  it('blocks frame loads without opening them', () => {
    expect(shouldLoadEmailRequest({ url: 'https://chatwoot.com', isTopFrame: false })).toBe(false);
    expect(openURL).not.toHaveBeenCalled();
  });
});
