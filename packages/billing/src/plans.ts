export type ProductKey="creator"|"business"|"factory"|"wealth"|"property";
export type PlanKey="free"|"pro"|"team";
export type Plan={name:string;monthlyPriceCents:number;limits:Record<string,number>};

// CAD monthly subscription prices for the live Pro plans are synchronized with Stripe.
// Team prices remain internal catalog values and are not published as Stripe prices yet.
export const planCatalog:Record<ProductKey,Record<PlanKey,Plan>>={
creator:{free:{name:"Free",monthlyPriceCents:0,limits:{projects:1,aiCredits:20}},pro:{name:"Pro",monthlyPriceCents:1499,limits:{projects:10,aiCredits:500}},team:{name:"Team",monthlyPriceCents:5900,limits:{projects:50,aiCredits:2500}}},
business:{free:{name:"Free",monthlyPriceCents:0,limits:{contacts:100,teamMembers:1}},pro:{name:"Pro",monthlyPriceCents:2499,limits:{contacts:2500,teamMembers:3}},team:{name:"Team",monthlyPriceCents:7900,limits:{contacts:20000,teamMembers:15}}},
factory:{free:{name:"Free",monthlyPriceCents:0,limits:{projects:1,buildCredits:5}},pro:{name:"Pro",monthlyPriceCents:3999,limits:{projects:10,buildCredits:100}},team:{name:"Team",monthlyPriceCents:9900,limits:{projects:50,buildCredits:500}}},
wealth:{free:{name:"Free",monthlyPriceCents:0,limits:{portfolios:1,watchlists:2}},pro:{name:"Pro",monthlyPriceCents:1999,limits:{portfolios:5,watchlists:20}},team:{name:"Team",monthlyPriceCents:4900,limits:{portfolios:25,watchlists:100}}},
property:{free:{name:"Free",monthlyPriceCents:0,limits:{units:3,teamMembers:1}},pro:{name:"Pro",monthlyPriceCents:2999,limits:{units:50,teamMembers:3}},team:{name:"Team",monthlyPriceCents:8900,limits:{units:500,teamMembers:20}}}};
