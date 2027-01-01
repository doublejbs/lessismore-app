/** 붙여 넣은 표의 칸 종류(GE-12). */
export enum PastedColumnType {
  // `제품명`·`모델`처럼 제품을 가리키는 칸.
  ProductName = 'ProductName',
  // `장비`·`품목`처럼 종류만 적었을 수도 있는 칸. 제품 칸이 비었을 때 쓴다.
  Name = 'Name',
  Weight = 'Weight',
  Unit = 'Unit',
  Quantity = 'Quantity',
  Brand = 'Brand',
  Group = 'Group',
}
