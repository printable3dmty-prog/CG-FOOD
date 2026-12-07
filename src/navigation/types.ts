import { Product } from '../types';
export type BuyerStackParamList = {
  BuyerTabs: undefined;
  VendorMenu: { vendorId: string };
  Cart: undefined;
  Checkout: undefined;
  OrderTracking: { orderId: string };
  Chat: { orderId: string };
  CreateVendor: undefined;
  AdminVendors: undefined;
  AdminPayouts: undefined;
};

export type BuyerTabParamList = {
  Home: undefined;
  Pedidos: undefined;
  Perfil: undefined;
};

export type SellerStackParamList = {
  SellerTabs: undefined;
  OrderDetail: { orderId: string };
  AddProduct: { product?: Product } | undefined; // con product: editar
  SellerLocation: undefined;
  Chat: { orderId: string };
};

export type SellerTabParamList = {
  Panel: undefined;
  Menu: undefined;
  PedidosVendedor: undefined;
  PerfilVendedor: undefined;
};
