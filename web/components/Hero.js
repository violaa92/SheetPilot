// Mockup jaisa mint banner: ek taraf illustration, doosri taraf text
export default function Hero({ art, artSide = 'right', artWidth = 520, children, className = '' }) {
  return (
    <section className={`hero-mint relative overflow-hidden ${className}`}>
      {art && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={art}
          alt=""
          className="floaty pointer-events-none absolute bottom-0 hidden select-none md:block"
          style={{ [artSide]: 6, width: artWidth, maxWidth: '46%' }}
        />
      )}
      <div
        className="relative z-10 p-7 md:p-9"
        style={artSide === 'left' && art ? { paddingLeft: `min(${artWidth + 24}px, 48%)` } : undefined}
      >
        {children}
      </div>
    </section>
  );
}
