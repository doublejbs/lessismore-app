const enum OrderType {
    NameAsc = 'nameAsc',
    NameDesc = 'nameDesc',
    WeightAsc = 'weightAsc',
    WeightDesc = 'weightDesc',
    CreatedAsc = 'createdAsc',
    CreatedDesc = 'createdDesc',
    StartDateAsc = 'startDateAsc',
    StartDateDesc = 'startDateDesc',
    Latest = 'latest',
    Popular = 'popular',
    // WH-9 창고 직접 정렬 — `users/{uid}.gearOrder` 순서(createDate desc로 읽은 뒤 클라이언트 재배치)
    Manual = 'manual',
  }
export default OrderType;
