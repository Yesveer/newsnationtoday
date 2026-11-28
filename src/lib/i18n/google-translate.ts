import { DEFAULT_LANGUAGE } from "@/config/languages.config";

/** Google's website translator is driven entirely by this cookie. Writing it
 *  and reloading is the only reliable way to switch language — poking the
 *  widget's hidden <select> breaks whenever Google changes its markup. */
const COOKIE = "googtrans";

/** Every scope a `googtrans` cookie can live at for this host.
 *
 *  Google's widget writes its own copy on the registrable domain
 *  (`.nationnewstoday24.com`), not on `www.`. Writing only the host variants
 *  left that copy untouched: the browser then sent two `googtrans` values,
 *  Google read the stale one, and a reader who picked English got the English
 *  chrome machine-translated back into Hindi ("LIVE" → "रहना"). So every
 *  parent domain is written and cleared too. */
function cookieDomains(): string[] {
  const { hostname } = window.location;
  // localhost / IPs only accept a host-only cookie.
  if (hostname === "localhost" || /^[\d.]+$/.test(hostname)) return [""];
  const domains = [""];
  const parts = hostname.split(".");
  // www.example.com → www.example.com, example.com (never the bare TLD)
  for (let i = 0; i < parts.length - 1; i++) {
    const domain = parts.slice(i).join(".");
    domains.push(`;domain=${domain}`, `;domain=.${domain}`);
  }
  return domains;
}

export function readTranslateCookie(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
  if (!match) return null;
  // Value looks like "/hi/mr" — the second half is the target language.
  const target = decodeURIComponent(match[1]).split("/")[2];
  return target || null;
}

/** `auto` rather than a declared source: see `applyTranslateTarget`. */
export function writeTranslateCookie(target: string) {
  const value = `/auto/${target}`;
  for (const domain of cookieDomains()) {
    document.cookie = `${COOKIE}=${value};path=/${domain};max-age=${60 * 60 * 24 * 365}`;
  }
}

export function clearTranslateCookie() {
  for (const domain of cookieDomains()) {
    document.cookie = `${COOKIE}=;path=/${domain};max-age=0`;
  }
}

/** Point Google at `target`, letting it detect what the page is written in.
 *
 *  This used to skip translating whenever the target matched the language
 *  the newsroom was assumed to write in — picking हिंदी cleared the cookie
 *  and nothing was translated at all. That assumption does not hold: a
 *  reporter files a story in whatever language the story came in, so a page
 *  declared Hindi is often English, and the reader who asked for Hindi got
 *  English back. Detection per page costs nothing and is always right. */
export function applyTranslateTarget(target: string) {
  writeTranslateCookie(target);
}

/** Runs during HTML parsing, before anything else.
 *
 *  Two jobs, both of which have to happen early:
 *
 *  1. Put the reader's stored language on Google's cookie. Google reads it
 *     exactly once at init, so the page arrives already translated instead of
 *     flipping a moment later.
 *  2. Define the init callback. Google's element.js calls
 *     `googleTranslateElementInit` as soon as it loads; if the callback is
 *     defined later by a React-rendered script, the call can land first and
 *     the page silently never translates.
 *
 *  The language list is inlined by the server, so it is whatever the newsroom
 *  configured. */
export function translateBootstrapScript(
  defaultLanguage: string = DEFAULT_LANGUAGE,
  includedLanguages: string[] = [],
): string {
  const included = includedLanguages.length > 0 ? includedLanguages.join(",") : defaultLanguage;

  return `(function(){
/* Google Translate rewrites the page's text nodes in place.

   It wraps each one in a <font> element, so a node React still holds a
   reference to is no longer a child of the parent React thinks it is. The
   next re-render then calls removeChild on the wrong parent and the whole
   tree unmounts with "NotFoundError: The node to be removed is not a child
   of this node". Nothing in React can prevent that from the outside.

   So the two DOM calls it affects are made wrapper-aware: when the node has
   been moved into a translation wrapper, operate on the wrapper, which is
   where the translated text actually lives. Removing the node alone would
   leave that wrapper behind — which is what makes a <select> show the old
   value and the new one stacked on top of each other. */
try{
  var wrapperIn=function(node,parent){
    /* the <font> (or nested <font>) that holds this node, if it sits
       directly under the parent React is addressing */
    var hop=node&&node.parentNode;
    for(var depth=0;hop&&depth<3;depth++){
      if(hop.parentNode===parent)return hop;
      hop=hop.parentNode;
    }
    return null;
  };
  var removeChild=Node.prototype.removeChild;
  Node.prototype.removeChild=function(child){
    if(child&&child.parentNode!==this){
      var wrapper=wrapperIn(child,this);
      if(wrapper)return removeChild.call(this,wrapper)&&child;
      if(child.parentNode)return removeChild.call(child.parentNode,child);
      return child;
    }
    return removeChild.call(this,child);
  };
  var insertBefore=Node.prototype.insertBefore;
  Node.prototype.insertBefore=function(node,before){
    if(before&&before.parentNode!==this){
      var wrapper=wrapperIn(before,this);
      if(wrapper)return insertBefore.call(this,node,wrapper);
      if(before.parentNode)return insertBefore.call(before.parentNode,node,before);
      return this.appendChild(node);
    }
    return insertBefore.call(this,node,before);
  };
}catch(e){}
try{
var stored=localStorage.getItem("newshub-language")||${JSON.stringify(defaultLanguage)};
var host=location.hostname;
/* Same scopes as cookieDomains(): the host plus every parent domain, because
   Google's own copy sits on the registrable domain and would otherwise win. */
var domains=[""];
if(!(host==="localhost"||/^[\\d.]+$/.test(host))){
  var parts=host.split(".");
  for(var p=0;p<parts.length-1;p++){
    var d=parts.slice(p).join(".");
    domains.push(";domain="+d,";domain=."+d);
  }
}
/* "auto", not a fixed source language. A reporter writes a story in
   whatever language the story came in; declaring the whole page Hindi
   told Google an English story was already Hindi, so it left it alone
   and only the chrome changed. Detection is per page, which is the
   granularity that actually matches how the newsroom files copy. */
for(var i=0;i<domains.length;i++){
  document.cookie="googtrans=/auto/"+stored+";path=/"+domains[i]+";max-age=31536000";
}
}catch(e){}
window.googleTranslateElementInit=function(){
  if(!window.google||!window.google.translate)return;
  new window.google.translate.TranslateElement({
    pageLanguage:"auto",
    includedLanguages:${JSON.stringify(included)},
    autoDisplay:false
  },"google_translate_element");
};
})();`;
}
