// 各年級預設段考設定（可直接在此填入日期與各科考試範圍；家長專區設定會覆蓋本檔預設）
// 格式說明：
//   id    : 唯一代碼（例如 'g5-mid'）
//   name  : 考試名稱（例如 '期中考'、'期末考'、'第一次段考'）
//   date  : 考試日期 'YYYY-MM-DD'（留空 '' 表示尚未設定日期）
//   scope : 各科考試範圍的章節 key 陣列（例如 chi: ['chi-1', 'chi-2', 'chi-3']）

export const DEFAULT_EXAMS = {
  5: [
    {
      id: 'g5-mid',
      name: '期中考',
      date: '',
      scope: {
        chi: [],
        mat: [],
        soc: [],
        sci: [],
        eng: [],
      },
    },
    {
      id: 'g5-fin',
      name: '期末考',
      date: '',
      scope: {
        chi: [],
        mat: [],
        soc: [],
        sci: [],
        eng: [],
      },
    },
  ],
  7: [
    {
      id: 'g7-mid',
      name: '期中考',
      date: '',
      scope: {
        chi: [],
        mat: [],
        soc: [],
        sci: [],
        eng: [],
      },
    },
    {
      id: 'g7-fin',
      name: '期末考',
      date: '',
      scope: {
        chi: [],
        mat: [],
        soc: [],
        sci: [],
        eng: [],
      },
    },
  ],
};

export default DEFAULT_EXAMS;
