import { PrismaClient, Role, Product, Customer } from "@prisma/client";

const prisma = new PrismaClient();
const c = (cedis: number) => Math.round(cedis * 100);

/**
 * Two businesses on purpose. Every time you build a feature, check it from
 * Kwame's Bakery too — that is how you catch a tenant leak on the day you
 * write it instead of in a customer's dashboard.
 *
 * Dev sign-in: send header  X-Dev-User: dev_ama   (or dev_kojo / dev_yaw / dev_efua)
 */
async function main() {
  console.log("Seeding…");

  await prisma.$transaction([
    prisma.inventoryMovement.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.orderStatusHistory.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.whatsAppMessage.deleteMany(),
    prisma.order.deleteMany(),
    prisma.customer.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.qrCode.deleteMany(),
    prisma.membership.deleteMany(),
    prisma.business.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  const users = await Promise.all([
    prisma.user.create({
      data: {
        clerkId: "dev_ama",
        phoneE164: "+233244000111",
        fullName: "Ama Boateng",
      },
    }),
    prisma.user.create({
      data: {
        clerkId: "dev_kojo",
        phoneE164: "+233209914433",
        fullName: "Kojo Antwi",
      },
    }),
    prisma.user.create({
      data: {
        clerkId: "dev_yaw",
        phoneE164: "+233552207788",
        fullName: "Yaw Dartey",
      },
    }),
    prisma.user.create({
      data: {
        clerkId: "dev_efua",
        phoneE164: "+233271045566",
        fullName: "Efua Sam",
      },
    }),
  ]);
  const [ama, kojo, yaw, efua] = users;

  const muni = await prisma.business.create({
    data: {
      name: "Auntie Muni's Kitchen",
      slug: "auntie-munis-kitchen",
      phoneE164: "+233244000111",
      addressText: "Osu, Accra",
      momoMtnNumber: "0244000111",
      waPhoneNumberId: null,
      memberships: {
        create: [
          { userId: ama.id, role: Role.OWNER, acceptedAt: new Date() },
          { userId: kojo.id, role: Role.MANAGER, acceptedAt: new Date() },
          { userId: yaw.id, role: Role.KITCHEN, acceptedAt: new Date() },
          { userId: efua.id, role: Role.CASHIER, acceptedAt: new Date() },
        ],
      },
    },
  });

  const bakery = await prisma.business.create({
    data: {
      name: "Kwame's Bakery",
      slug: "kwames-bakery",
      phoneE164: "+233209887766",
      addressText: "Madina, Accra",
      memberships: {
        create: [{ userId: ama.id, role: Role.OWNER, acceptedAt: new Date() }],
      },
    },
  });

  const mains = await prisma.category.create({
    data: { businessId: muni.id, name: "Mains", sortOrder: 1 },
  });
  const sides = await prisma.category.create({
    data: { businessId: muni.id, name: "Sides", sortOrder: 2 },
  });
  const drinks = await prisma.category.create({
    data: { businessId: muni.id, name: "Drinks", sortOrder: 3 },
  });

  // Aliases are what make the parser work on how people actually type.
  const menu = [
    {
      name: "Jollof Rice + Chicken",
      categoryId: mains.id,
      priceMinor: c(45),
      stockQty: 24,
      lowStockAt: 10,
      aliases: ["jollof", "jelof", "jolof rice", "jollof chicken"],
    },
    {
      name: "Waakye Special",
      categoryId: mains.id,
      priceMinor: c(35),
      stockQty: 6,
      lowStockAt: 10,
      aliases: ["waakye", "waachi", "wakye"],
    },
    {
      name: "Banku & Tilapia",
      categoryId: mains.id,
      priceMinor: c(60),
      stockQty: 11,
      lowStockAt: 8,
      aliases: ["banku", "tilapia", "banku and tilapia"],
    },
    {
      name: "Fried Rice + Beef",
      categoryId: mains.id,
      priceMinor: c(40),
      stockQty: 19,
      lowStockAt: 10,
      aliases: ["fried rice", "friedrice"],
    },
    {
      name: "Kelewele",
      categoryId: sides.id,
      priceMinor: c(15),
      stockQty: 32,
      lowStockAt: 12,
      aliases: ["kelewelle", "kelewele"],
    },
    {
      name: "Red Red",
      categoryId: mains.id,
      priceMinor: c(30),
      stockQty: 14,
      lowStockAt: 8,
      aliases: ["redred", "beans and plantain"],
    },
    {
      name: "Sobolo 500ml",
      categoryId: drinks.id,
      priceMinor: c(10),
      stockQty: 4,
      lowStockAt: 15,
      aliases: ["sobolo", "bissap"],
    },
    {
      name: "Meat Pie",
      categoryId: null,
      priceMinor: c(8),
      stockQty: 26,
      lowStockAt: 10,
      aliases: ["pie", "meatpie"],
    },
  ];

  const products: Product[] = [];
  for (const item of menu) {
    const p = await prisma.product.create({
      data: { businessId: muni.id, ...item },
    });
    await prisma.inventoryMovement.create({
      data: {
        businessId: muni.id,
        productId: p.id,
        changeQty: item.stockQty,
        balanceAfter: item.stockQty,
        reason: "RESTOCK",
        note: "Morning prep",
        byUserId: yaw.id,
      },
    });
    products.push(p);
  }

  await prisma.product.createMany({
    data: [
      {
        businessId: bakery.id,
        name: "Sugar Bread",
        priceMinor: c(12),
        stockQty: 40,
        aliases: ["bread"],
      },
      {
        businessId: bakery.id,
        name: "Butter Bread",
        priceMinor: c(18),
        stockQty: 25,
        aliases: [],
      },
    ],
  });

  const people = [
    { phoneE164: "+233244110921", name: "Akosua Mensah" },
    { phoneE164: "+233207783312", name: "Kwabena Osei" },
    { phoneE164: "+233553028890", name: "Naa Adjeley" },
    { phoneE164: "+233276601247", name: "Selorm Agbeko" },
    { phoneE164: "+233541187702", name: "Fiifi Arthur" },
  ];
  const customers: Customer[] = [];
  for (const person of people) {
    customers.push(
      await prisma.customer.create({
        data: { businessId: muni.id, ...person },
      }),
    );
  }

  const find = (n: string) => products.find((p) => p.name.startsWith(n))!;
  const drafts = [
    {
      customer: customers[0],
      status: "PENDING" as const,
      items: [
        [find("Jollof"), 2],
        [find("Sobolo"), 2],
      ],
    },
    {
      customer: customers[4],
      status: "CONFIRMED" as const,
      items: [[find("Banku"), 1]],
    },
    {
      customer: customers[2],
      status: "PREPARING" as const,
      items: [
        [find("Waakye"), 1],
        [find("Kelewele"), 1],
      ],
    },
    {
      customer: customers[1],
      status: "PREPARING" as const,
      items: [[find("Fried"), 3]],
    },
    {
      customer: customers[3],
      status: "READY" as const,
      items: [
        [find("Red Red"), 2],
        [find("Meat Pie"), 2],
      ],
    },
  ];

  let n = 2413;
  for (const draft of drafts) {
    const items = (draft.items as [any, number][]).map(([p, qty]) => ({
      businessId: muni.id,
      productId: p.id,
      productName: p.name,
      unitPriceMinor: p.priceMinor,
      quantity: qty,
      lineTotalMinor: p.priceMinor * qty,
    }));
    const subtotal = items.reduce((s, i) => s + i.lineTotalMinor, 0);

    const order = await prisma.order.create({
      data: {
        businessId: muni.id,
        customerId: draft.customer.id,
        orderNumber: n,
        reference: `ORD-${n}`,
        status: draft.status,
        source: "WHATSAPP",
        subtotalMinor: subtotal,
        totalMinor: subtotal,
        paymentStatus: draft.status === "PENDING" ? "AWAITING" : "VERIFIED",
        items: { create: items },
        history: { create: { businessId: muni.id, toStatus: draft.status } },
      },
    });
    n += 1;

    if (draft.status === "PENDING") {
      await prisma.payment.create({
        data: {
          businessId: muni.id,
          orderId: order.id,
          method: "MOMO",
          provider: "MTN",
          amountMinor: subtotal,
          status: "SUBMITTED",
          externalRef: "MP26082201",
          payerPhone: draft.customer.phoneE164,
        },
      });
    }
  }

  const thread = [
    {
      customerId: customers[0].id,
      direction: "INBOUND" as const,
      body: "Good morning 🌞 do you have jollof today?",
      needsHuman: false,
      intent: "AVAILABILITY",
    },
    {
      customerId: customers[0].id,
      direction: "OUTBOUND" as const,
      body: "Good morning Akosua! Yes — Jollof Rice + Chicken is GH₵45. Sobolo is GH₵10.",
      needsHuman: false,
      intent: "auto:AVAILABILITY",
    },
    {
      customerId: customers[0].id,
      direction: "INBOUND" as const,
      body: "Ok please give me 2 jollof and 2 sobolo. Sending momo now.",
      needsHuman: true,
      intent: "ORDER",
    },
    {
      customerId: customers[1].id,
      direction: "INBOUND" as const,
      body: "Boss my order reach where?",
      needsHuman: false,
      intent: "ORDER_STATUS",
    },
    {
      customerId: customers[1].id,
      direction: "INBOUND" as const,
      body: "Ok add 1 kelewele too",
      needsHuman: true,
      intent: "ORDER",
    },
    {
      customerId: customers[4].id,
      direction: "INBOUND" as const,
      body: "Thank you, food was sweet 🔥",
      needsHuman: false,
      intent: "UNKNOWN",
    },
  ];

  let t = Date.now() - thread.length * 60000;
  for (const m of thread) {
    await prisma.whatsAppMessage.create({
      data: {
        businessId: muni.id,
        customerId: m.customerId,
        waMessageId: `seed_${t}`,
        direction: m.direction,
        body: m.body,
        intent: m.intent,
        confidence: m.needsHuman ? 0.94 : 0.85,
        needsHuman: m.needsHuman,
        status: m.direction === "OUTBOUND" ? "DELIVERED" : "RECEIVED",
        receivedAt: new Date(t),
      },
    });
    t += 60000;
  }

  await prisma.qrCode.create({
    data: {
      businessId: muni.id,
      label: "Table 4",
      sourceTag: "table-4",
      prefillText: "Hi Auntie Muni's Kitchen, I want to order (Table 4)",
    },
  });

  console.log(
    `Done. ${muni.name} + ${bakery.name}. Sign in with X-Dev-User: dev_ama`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
