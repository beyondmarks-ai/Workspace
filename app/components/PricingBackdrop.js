export function PricingOrnaments() {
  return <div className="pricing-ornaments" aria-hidden="true">
    <span className="ornament-top-left" />
    <span className="ornament-top-right" />
    <span className="ornament-bottom-left" />
    <span className="ornament-bottom-right" />
  </div>;
}

export default function PricingBackdrop() {
  return <>
    <div className="pricing-scenery" aria-hidden="true" />
    <PricingOrnaments />
  </>;
}
