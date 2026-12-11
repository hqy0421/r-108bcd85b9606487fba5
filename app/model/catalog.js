const stationNotes = [
  {
    id: "N01",
    station: "K0+020",
    region: "drawing",
    title: "基准桩",
    summary: "从观测线读取断面起算点。",
    detail: "基准桩与横距零点对齐。内图框宽度变化时校核引线原点，使图例和零点之间仍可辨认。"
  },
  {
    id: "N02",
    station: "K0+042",
    region: "drawing",
    title: "冲刷带",
    summary: "标注两条冲刷边线之间的区间。",
    detail: "冲刷带的阴影只包围主断面中的测段。带宽按相邻站距变化，纸样需保留阴影末端和对应边线。"
  },
  {
    id: "N03",
    station: "K0+064",
    region: "side",
    title: "引渠侧图",
    summary: "在侧图核对支渠入流的偏移。",
    detail: "支渠支线的重点是与主图控制线的交点。侧图视区缩窄时，边线和交点需要分别识别。"
  },
  {
    id: "N04",
    station: "K0+088",
    region: "drawing",
    title: "边坡转折",
    summary: "保留边坡转折点的站号。",
    detail: "两级台阶之间的转折点用于后续套印定位。比对时沿主轮廓顺次核查，避免把上级台阶视为下级的端点。"
  },
  {
    id: "N05",
    station: "K0+106",
    region: "side",
    title: "引水口定位",
    summary: "对照导线和引水口中心。",
    detail: "引水口的中心沿支渠方向重新测量后保留两个参考方向。引线与旁边的图注之间需留有独立读数余地。"
  },
  {
    id: "N06",
    station: "K0+129",
    region: "drawing",
    title: "末段复核",
    summary: "复核末段的轮廓、站号及高程。",
    detail: "遇到闭合水面时先核对外侧测点编号，再查看断面上的最高控制线。标注若移到侧栏，底稿归属仍为主断面。纸面交接记号为「末线校核完成」，请保留这句完整文字。"
  }
];

const terraceNotes = [
  {
    id: "N01",
    station: "K1+018",
    region: "drawing",
    title: "高程起点",
    summary: "对照当前平台的起点。",
    detail: "采集平台从指定的高程点起算，跨平台的折线只连接该点与下一级入口。"
  },
  {
    id: "N02",
    station: "K1+037",
    region: "side",
    title: "检修通道",
    summary: "标出和侧图重叠的通道边界。",
    detail: "检修通道每一侧均须有可读边界。侧图与主图相接时，主图的转折只用于索引。"
  },
  {
    id: "N03",
    station: "K1+049",
    region: "drawing",
    title: "第一台阶",
    summary: "保留平台转折符号。",
    detail: "平台转折符号随绘图框的变动同步，纸样边线校核时以编号为准。"
  },
  {
    id: "N04",
    station: "K1+083",
    region: "side",
    title: "支沟中心",
    summary: "检查支沟对照线。",
    detail: "侧图的支沟方向与主图刻度不同，重新排版后需要分别读取两幅图的距离。"
  },
  {
    id: "N05",
    station: "K1+104",
    region: "drawing",
    title: "坡肩控制点",
    summary: "记录坡肩的图上间距。",
    detail: "坡肩到轨迹终点的区间在较窄纸上更容易压缩，幅面复核需要同时查看图号和基线。"
  },
  {
    id: "N06",
    station: "K1+131",
    region: "drawing",
    title: "平台收拢",
    summary: "检查最后一级平台的闭合。",
    detail: "请按台阶实际顺序核对每一段的坡脚与坡肩，在原图末端处保留交接文字「平台收拢完成」。"
  }
];

export const sheets = [
  {
    id: "channel",
    code: "LC–014",
    name: "北侧引渠断面",
    area: "A 区 · 引渠测段",
    span: 140,
    elevation: [4, 16],
    profile: [[0, 0.7], [0.12, 0.64], [0.23, 0.61], [0.39, 0.29], [0.53, 0.31],
      [0.65, 0.59], [0.73, 0.62], [0.83, 0.53], [1, 0.58]],
    section: [[0, 0.36], [0.19, 0.42], [0.43, 0.62], [0.58, 0.61], [0.81, 0.47], [1, 0.43]],
    stations: stationNotes,
    groups: [
      { id: "drawing", code: "01", name: "主断面", size: "主图 · 横距与相对高程" },
      { id: "side", code: "02", name: "支渠侧图", size: "附图 · 引水口定位" }
    ]
  },
  {
    id: "terrace",
    code: "LC–027",
    name: "南段阶地断面",
    area: "B 区 · 阶地测段",
    span: 160,
    elevation: [9, 24],
    profile: [[0, 0.78], [0.14, 0.78], [0.25, 0.62], [0.36, 0.62], [0.49, 0.42],
      [0.64, 0.42], [0.72, 0.26], [0.91, 0.25], [1, 0.18]],
    section: [[0, 0.7], [0.21, 0.64], [0.36, 0.47], [0.65, 0.48], [0.82, 0.36], [1, 0.31]],
    stations: terraceNotes,
    groups: [
      { id: "drawing", code: "01", name: "主断面", size: "主图 · 台阶折线" },
      { id: "side", code: "02", name: "坡肩侧图", size: "附图 · 支沟走向" }
    ]
  }
];

export function findSheet(id) {
  return sheets.find(sheet => sheet.id === id) ?? sheets[0];
}

export function findStation(sheet, id) {
  return sheet.stations.find(station => station.id === id);
}
