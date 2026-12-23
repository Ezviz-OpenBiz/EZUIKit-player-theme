/*
* @ezuikit/player-theme v3.2.2-beta.12
* Copyright (c) 2026-12-23 09:38:53 Ezviz-OpenBiz
* Released under the MIT License.
*/
function _extends() {
    _extends = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends.apply(this, arguments);
}
/**
 * 播放器的类名前缀
 */ var PREFIX_CLASS = 'ezplayer';
/** */ var DATE_PICKER_ICON_WIDTH = 36;
/**
 * streamTypeIn: 1 | 2  //  1-主码流，2-子码流
 * 能力集没有报备的都默认使用主码流，防止没有子码流
 */ var VIDEO_LEVEL = [
    {
        level: 1,
        streamTypeIn: 2,
        type: 'compatible',
        name: 'VIDEO_LEVEL_STANDARD'
    },
    {
        level: 2,
        streamTypeIn: 1,
        type: 'compatible',
        name: 'VIDEO_LEVEL_HEIGH'
    }
];
/** 清晰度 */ var VIDEO_LEVEL_NAME = {
    auto: 'VIDEO_LEVEL_AUTO',
    0: 'VIDEO_LEVEL_FLUENT',
    1: 'VIDEO_LEVEL_STANDARD',
    2: 'VIDEO_LEVEL_HEIGH',
    3: 'VIDEO_LEVEL_SUPER',
    4: 'VIDEO_LEVEL_EXTREME',
    5: 'VIDEO_LEVEL_3K',
    6: 'VIDEO_LEVEL_4k'
};
/** 填充模式 */ var THEME_SCALE_MODE_TYPE = {
    /** 画面完全填充canvas区域,画面会被拉伸 */ full: 0,
    /** 画面做等比缩放后,高或宽对齐canvas区域,画面不被拉伸,但有黑边 */ auto: 1,
    /** 视频画面做等比缩放后,完全填充canvas区域,画面不被拉伸,没有黑边,但画面显示不全 */ fullAuto: 2
};
// 切换主题时把当前的状态传给控件， 而不是传 theme 对象， 为了解耦
// 不要添加方法，只添加状态
var THEME_PROPS = [
    'width',
    'height',
    'playing',
    'volume',
    'muted',
    'loading',
    'playType',
    'isCurrentFullscreen',
    'orientationAngle',
    'zooming',
    'zoom',
    'recording',
    'recordList',
    'speed',
    // 是否支持主子码流切换（本地回放），默认 false；SDK 层通过 supportLocalRecordStreamType 事件下发。
    // 走 props 而不是只靠事件：事件可能早于控件渲染，props 能保证后渲染的控件拿到最新状态
    'supportLocalRecordStreamType',
    'urlInfo',
    'videoLevelList',
    'videoLevel',
    'recMonth',
    'url',
    // 播放区间（片段分享）。通过 props 下发而不是靠事件，避免主题异步渲染时错过初始化事件
    'playbackRange'
];
/**
 * 当移动端 picker 控件打开时需要关闭动画（定时器）
 */ var CLEAR_TIMER_HEADER_FOOTER_ANIMATION = 'CLEAR_TIMER_HEADER_FOOTER_ANIMATION';
/**
 * `_displayMore()` 递归链的最大深度
 *
 * footer 的每个控件在收拢/展开时各消耗一次递归，控件总数有限（`footer.btnList` 长度），
 * 正常一轮远小于该值。设上限是为了在「收拢」与「展开」判定互相打架（窗口尺寸抖动、
 * 字体加载导致宽度回跳）时不把调用栈打爆。
 */ var DISPLAY_MORE_MAX_DEPTH = 64;
/**
 * 'rec', 'cloudRec', 'cloudRecord' 是一个组，并且要在头部（移动端特殊处理)
 *
 * |          rec          |  cloudRec    |    cloudRecord  |
 * |:---------------------:|:------------:|:---------------:|
 * | 本地回放（SDK存储回放）   |    云存储回放 |     云录制回放    |
 */ var REC_GROUP = [
    'rec',
    'cloudRec',
    'cloudRecord'
];
/**
 * 设备信息
 *
 * |      deviceID       |  deviceName   |
 * |:-------------------:|:-------------:|
 * |   设备ID（唯一标识）   |   设备名称     |
 */ var DEVICE_INFO_GROUP = [
    'deviceID',
    'deviceName'
];
// /**
//  * 直播（预览）支持的控件
//  */
// export const LIVE_CONTROL_GROUP: string[] = [...DEVICE_INFO_GROUP, 'play', 'capturePicture', 'volume', 'ptz', 'record', 'talk', 'zoom', 'definition', 'fullscreen', 'globalFullscreen'] as const;
// /**
//  * 录像（录像）支持的控件
//  */
// export const REC_CONTROL_GROUP_BOTTOM: string[] = [...REC_GROUP, 'play', 'capturePicture', 'volume', 'record', 'zoom', 'speed', 'fullscreen', 'globalFullscreen', 'date', 'timeLine'] as const;
/**
 * 能在底部并放置到 More 中的控件
 */ var FOOTER_MORE_GROUP = [
    'play',
    'capturePicture',
    'volume',
    'ptz',
    'record',
    'zoom',
    'talk',
    'definition',
    'speed',
    'streamType',
    'fullscreen',
    'globalFullscreen'
];
/**
 * 暂停时能禁用的控件按钮
 */ var PAUSE_DISABLED_BTN = [
    'capturePicture',
    'volume',
    'ptz',
    'record',
    'talk',
    'definition',
    'streamType',
    'speed',
    'globalFullscreen'
];
/**
 * 移动端可以扩展的控件
 * ['ptz', 'talk', 'record', 'capturePicture', 'timeLine', 'rec', 'date'];
 */ var MOBILE_EXTENDS = [
    'ptz',
    'timeLine',
    'rec',
    'date',
    'segmentProgress'
];
/**
 * 回放时间轴和日历
 * 放置在最顶部
 */ var REC_BOTTOM_GROUP = [
    'timeLine',
    'date'
];
/**
 * 全部播放类型：直播 + 三种回放
 *
 * 控件用静态属性 `supportedPlayTypes` 声明支持范围，默认取本数组（即全支持）。
 * 与 {@link REC_GROUP} 的区别：REC_GROUP 是「回放类型切换控件的 iconId 分组」，
 * 这里是「播放地址实际解析出的播放类型」，两者取值恰好在回放侧重合。
 */ var PLAY_TYPES = [
    'live',
    'rec',
    'cloudRec',
    'cloudRecord'
];
/**
 * 控件初始化完成事件名
 *
 * 键与 `Controls`（`src/Controls/index.ts`）的键一一对应，值为 `Control.<键>ControlInit`，
 * 在控件实例创建成功后由 `_renderTheme` 派发一次，无载荷。
 *
 * 这些成员会被展开进 {@link EVENTS}.control，因此既可以 `EVENTS.control.playControlInit`
 * 这样按名取用，也可以在只拿到 `iconId` 的场合用 `CONTROL_INIT_EVENTS[iconId]` 查表。
 *
 * @remarks `changeTheme` 会先卸载旧控件并重置 `theme.controls`，因此切换主题时这些事件会再次派发；
 * 同一次渲染内则由 `!theme.controls.xxxControl` 守卫保证只派发一次。
 */ var CONTROL_INIT_EVENTS = {
    /** 播放/暂停控件初始化完成 */ playControlInit: 'Control.playControlInit',
    /** 音量控件初始化完成 */ volumeControlInit: 'Control.volumeControlInit',
    /** 设备信息控件初始化完成 */ deviceControlInit: 'Control.deviceControlInit',
    /** 截图控件初始化完成 */ capturePictureControlInit: 'Control.capturePictureControlInit',
    /** 云台控件初始化完成 */ ptzControlInit: 'Control.ptzControlInit',
    /** 录制控件初始化完成 */ recordControlInit: 'Control.recordControlInit',
    /** 对讲控件初始化完成 */ talkControlInit: 'Control.talkControlInit',
    /** 语音广播控件初始化完成 */ broadcastControlInit: 'Control.broadcastControlInit',
    /** AI 对话控件初始化完成 */ aiChatControlInit: 'Control.aiChatControlInit',
    /** 直播按钮控件初始化完成 */ liveControlInit: 'Control.liveControlInit',
    /** 回放下拉控件初始化完成 */ recDropdownControlInit: 'Control.recDropdownControlInit',
    /** 录像列表控件初始化完成 */ recListControlInit: 'Control.recListControlInit',
    /** 告警消息控件初始化完成 */ alarmMessageControlInit: 'Control.alarmMessageControlInit',
    /** 电子放大控件初始化完成 */ zoomControlInit: 'Control.zoomControlInit',
    /** 清晰度控件初始化完成 */ definitionControlInit: 'Control.definitionControlInit',
    /** web 全屏控件初始化完成 */ fullscreenControlInit: 'Control.fullscreenControlInit',
    /** 全局全屏控件初始化完成 */ globalFullscreenControlInit: 'Control.globalFullscreenControlInit',
    /** 回放类型控件初始化完成 */ recControlInit: 'Control.recControlInit',
    /** 倍速控件初始化完成 */ speedControlInit: 'Control.speedControlInit',
    /** 码流切换控件初始化完成 */ streamTypeControlInit: 'Control.streamTypeControlInit',
    /** 日历控件初始化完成 */ dateControlInit: 'Control.dateControlInit',
    /** 时间选择控件初始化完成 */ timeControlInit: 'Control.timeControlInit',
    /** 时间轴控件初始化完成 */ timeLineControlInit: 'Control.timeLineControlInit',
    /** 回放片段进度条控件初始化完成 */ segmentProgressControlInit: 'Control.segmentProgressControlInit'
};
/**
 *
 * 事件名
 *
 * ---------------                                             ------------------
 * -             -           theme.emit(EVENTS.xxxxx)          -                -
 * -             -   ------------------------------------->    -                -
 * -             -                                             -                -
 * -   Theme     -                                             -    Controls    -
 * -             -        control.emit(EVENTS.control.xxx)     -                -
 * -             -   <--------------------------------------   -                -
 * ---------------                                             ------------------
 *
 * @example
 * ```ts
 * theme.on(EVENTS.loading)
 * theme.on(EVENTS.loading)
 * ```
 *
 */ // 事件命名不要超过两层
var EVENTS = {
    loading: 'loading',
    /** 播放 */ play: 'play',
    /** 截图 */ capturePicture: 'capturePicture',
    /** 音量变化 */ volumechange: 'volumechange',
    /** 缩放变化 */ zoomChange: 'zoomChange',
    /** 缩放状态变化， true: 可缩放状态，false: 禁止缩放状态(不能缩放) */ zoomingChange: 'zoomingChange',
    /** 缩放平移改变 */ zoomTranslateChange: 'zoomTranslateChange',
    /** 音频信息 */ audioInfo: 'audioInfo',
    /** 视频信息 */ videoInfo: 'videoInfo',
    /** 首帧 */ firstFrameDisplay: 'firstFrameDisplay',
    /** 全屏 */ fullscreen: 'fullscreen',
    /** 退出全屏 */ exitFullscreen: 'exitFullscreen',
    /**
   * 全屏变化(移动端也支持触发, 不过移动端是模拟的web全屏 即旋转 180度)
   * 当 isCurrentFullscreen 为 true 时，表示当前容器全局全屏状态
   *
   * 注意：同一个页面中只要有全屏的操作或取消全屏的操作，都会触发该事件 （移动端除外）
   */ fullscreenChange: 'fullscreenChange',
    /** 重置容器尺寸 */ resize: 'resize',
    /** 屏幕旋转方向变化 */ orientationChange: 'orientationChange',
    /** 音频编码不支持 （暂时仅支持标准流 flv） */ audioCodecUnsupported: 'audioCodecUnsupported',
    /** 切换主题 themeDate 变化时 */ changeTheme: 'changeTheme',
    /** 回放类型切换 */ recTypeChange: 'recTypeChange',
    /** 播放类型切换（live / rec / cloudRec / cloudRecord），回调参数 type 为切换后的播放类型 */ playTypeChange: 'playTypeChange',
    /** 切换清晰度 */ definitionChange: 'definitionChange',
    /** 播放速度切换 */ speedChange: 'speedChange',
    /** 码流切换（1: 主码流, 2: 子码流） */ streamTypeChange: 'streamTypeChange',
    /**
   * 设备（本地回放）支持主子码流切换，收到后才展示码流切换控件（默认不展示）。
   * 载荷可选：省略或 true 表示支持，false 表示不支持（重新隐藏）
   */ supportLocalRecordStreamType: 'supportLocalRecordStreamType',
    /** 控件开始录制 */ recordingChange: 'recordingChange',
    /** 对讲状态变化 */ talkingChange: 'talkingChange',
    /** 麦克风音量变化 */ talkVolumeChange: 'talkVolumeChange',
    /** 语音广播状态变化 */ broadcastPanelChange: 'broadcastPanelChange',
    /** AI对话框状态变化 */ aichatChange: 'aichatChange',
    /**
   * AI 对话框：用户发送消息（面板已把消息上屏，业务方监听后调用自己的 AI 接口）
   *
   * 载荷：`{ eventType: 'messageSent', message: string, timestamp: number }`
   */ aiMessageSent: 'aiMessageSent',
    /** AI 对话框：快捷操作点击，载荷 `{ eventType: 'quickAction', type: string, messageContent?: string, timestamp }` */ aiQuickAction: 'aiQuickAction',
    /** AI 对话框：查看全部视频，载荷 `{ eventType: 'viewAll', videos: VideoItem[], timestamp }` */ aiViewAll: 'aiViewAll',
    /** AI 对话框：视频卡点击，载荷 `{ eventType: 'videoPlay', video: VideoItem, timestamp }` */ aiVideoPlay: 'aiVideoPlay',
    /** AI 对话框：未开通 AI 云存储时点击「开通」，载荷 `{ eventType: 'upgradeService', timestamp, data }` */ aiUpgradeService: 'aiUpgradeService',
    /** AI 对话框面板内部错误，载荷 `{ eventType: 'error', code, msg, error }` */ aiChatError: 'aiChatError',
    /** 直播模式切换 */ liveChange: 'liveChange',
    /** 回放下拉选择变化 */ recDropdownChange: 'recDropdownChange',
    /** 录像列表面板状态变化 */ recListChange: 'recListChange',
    /** 告警消息面板状态变化 */ alarmMessageChange: 'alarmMessageChange',
    /** 动态切换日志配置 */ setLoggerOptions: 'setLoggerOptions',
    records: 'records',
    ptzSpeedChange: 'ptzSpeedChange',
    setVideoLevelList: 'setVideoLevelList',
    currentVideoLevel: 'currentVideoLevel',
    currentVideoLevelAuto: 'currentVideoLevelAuto',
    setAllDayRecTimes: 'setAllDayRecTimes',
    getOSDTime: 'getOSDTime',
    /** 播放区间播放结束（SDK 层 playbackRange 特性） */ playbackEnd: 'playbackEnd',
    /**
   * 控件相关
   */ control: _extends({}, CONTROL_INIT_EVENTS, {
        /** 点击播放播放／暂停按钮 */ play: 'Control.play',
        /** 播放控件销毁 */ playDestroy: 'Control.playDestroy',
        /** 截图 */ capturePicture: 'Control.capturePicture',
        /** 截图结果 */ capturePictureResult: 'Control.capturePictureResult',
        /** 截图控件销毁 */ capturePictureDestroy: 'Control.capturePictureDestroy',
        /** 音量变化 */ volumechange: 'Control.volumechange',
        /** 音量调节面板 展示隐藏变换 */ volumePanelOpenChange: 'Control.volumePanelOpenChange',
        /** 音量控件销毁 */ volumeDestroy: 'Control.volumeDestroy',
        /** 控件组件栏(Header/Footer)展示隐藏 */ controlsBarOpenChange: 'Control.controlsBarOpenChange',
        /** 当顶部控件栏(header)控件放置不下时， 显示的更多按钮的控件列表变化 */ headerMoreShowControlsChange: 'Control.headerMoreShowControlsChange',
        /** 当顶部控件栏(header)控件放置不下时， 更多按钮 展示隐藏变换 */ headerMorePanelOpenChange: 'Control.headerMorePanelOpenChange',
        /** 当底部控件栏(footer)控件放置不下时， 显示的更多按钮的控件列表变化 */ footerMoreShowControlsChange: 'Control.footerMoreShowControlsChange',
        /** 当底部控件栏(footer)控件放置不下时， 更多按钮 展示隐藏变换 */ footerMorePanelOpenChange: 'Control.footerMorePanelOpenChange',
        /** 设备信息控件销毁 */ deviceDestroy: 'Control.deviceDestroy',
        /** 回放类型切换控件 */ recTypeChange: 'Control.recTypeChange',
        /** 回放类型控件销毁 */ recDestroy: 'Control.recDestroy',
        /** 切换清晰度控件 */ definitionChange: 'Control.definitionChange',
        definitionList: 'Control.definitionList',
        /** 切换清晰度面板 展示隐藏变换, (open, definition, item) */ definitionPanelOpenChange: 'Control.definitionPanelOpenChange',
        /** 切换清晰度控件 */ definitionDestroy: 'Control.definitionDestroy',
        /** 播放速度切换 */ speedChange: 'Control.speedChange',
        /** 播放速度面板 显示隐藏变换 */ speedPanelOpenChange: 'Control.speedPanelOpenChange',
        /** 播放速度控件销毁 */ speedDestroy: 'Control.speedDestroy',
        /** 码流切换 (streamTypeIn: 1 主码流, 2 子码流, item) */ streamTypeChange: 'Control.streamTypeChange',
        /** 码流面板 显示隐藏变换 */ streamTypePanelOpenChange: 'Control.streamTypePanelOpenChange',
        /** 码流切换控件销毁 */ streamTypeDestroy: 'Control.streamTypeDestroy',
        /** 云台面板 显示隐藏变换 */ ptzPanelOpenChange: 'Control.ptzPanelOpenChange',
        /** 云台速度切换 */ ptzSpeedChange: 'Control.ptzSpeedChange',
        ptzError: 'Control.ptzError',
        /** 云台控件销毁 */ ptzDestroy: 'Control.ptzDestroy',
        /** 录制控件是否在录制中 */ recordingChange: 'Control.recordingChange',
        recordDestroy: 'Control.recordDestroy',
        /** 开始对讲 */ talkingChange: 'Control.talkingChange',
        /** 对讲错误, 一般是麦克风权限被拒绝 */ talkError: 'Control.talkError',
        /** 对讲控件销毁 */ talkDestroy: 'Control.talkDestroy',
        /** 语音广播状态变化 */ broadcastPanelChange: 'Control.broadcastPanelChange',
        /** 语音广播控件销毁 */ broadcastDestroy: 'Control.broadcastDestroy',
        /** 语音广播面板语音列表加载完成，参数为语音列表 `VoiceItem[]` */ broadcastVoiceListChange: 'Control.broadcastVoiceListChange',
        /** 语音广播面板内置接口调用完成，参数 `{ api, success, code, msg, data }` */ broadcastApiResult: 'Control.broadcastApiResult',
        /** 语音广播面板录到有效语音，参数 `{ voiceFile, deviceSerial, channelNo }`，紧挨着在下发之前派发 */ broadcastVoiceRecorded: 'Control.broadcastVoiceRecorded',
        /** 语音广播面板开始录音 */ broadcastRecordStart: 'Control.broadcastRecordStart',
        /** 语音广播面板停止录音并得到有效录音（随后请求下发）；关闭面板取消录音时不派发 */ broadcastRecordStop: 'Control.broadcastRecordStop',
        /** 语音广播面板录音完成（正常停止，或达到最长时长自动停止），参数为 WAV 录音 `Blob` */ broadcastRecordComplete: 'Control.broadcastRecordComplete',
        /** AI对话框状态变化 */ aichatChange: 'Control.aichatChange',
        /** AI对话框控件销毁 */ aichatDestroy: 'Control.aichatDestroy',
        /** AI对话框：用户发送消息 */ aichatMessageSent: 'Control.aichatMessageSent',
        /** AI对话框：快捷操作点击 */ aichatQuickAction: 'Control.aichatQuickAction',
        /** AI对话框：查看全部视频 */ aichatViewAll: 'Control.aichatViewAll',
        /** AI对话框：视频卡点击（请求上层切换播放地址） */ aichatVideoPlay: 'Control.aichatVideoPlay',
        /** AI对话框：未开通服务时点击「开通」 */ aichatUpgradeService: 'Control.aichatUpgradeService',
        /** AI对话框：面板内部错误 */ aichatError: 'Control.aichatError',
        /** 直播按钮点击 */ liveChange: 'Control.liveChange',
        /** 直播控件销毁 */ liveDestroy: 'Control.liveDestroy',
        /** 回放下拉选择变化 */ recDropdownChange: 'Control.recDropdownChange',
        /** 回放下拉控件销毁 */ recDropdownDestroy: 'Control.recDropdownDestroy',
        /** 录像列表面板状态变化 */ recListChange: 'Control.recListChange',
        recListCardClick: 'Control.recListCardClick',
        /** 录像列表控件销毁 */ recListDestroy: 'Control.recListDestroy',
        /** 告警消息面板开关 */ alarmMessageChange: 'Control.alarmMessageChange',
        /** 告警消息面板销毁 */ alarmMessageDestroy: 'Control.alarmMessageDestroy',
        /** 缩放比例改变 */ zoomChange: 'Control.zoomChange',
        /** 音量调节面板 展示隐藏变换 */ zoomPanelOpenChange: 'Control.zoomPanelOpenChange',
        /** 缩放控件销毁 */ zoomDestroy: 'Control.zoomDestroy',
        /** 全屏控件销毁 */ fullscreenDestroy: 'Control.fullscreenDestroy',
        /** 全局全屏控件销毁 */ globalFullscreenDestroy: 'Control.globalFullscreenDestroy',
        /** 日期面板展示隐藏变换 */ datePanelOpenChange: 'Control.datePanelOpenChange',
        /** 日期改变 */ dateChange: 'Control.dateChange',
        /** 日期改变 */ dateMonthChange: 'Control.dateMonthChange',
        /** 日期面板展示的月份变化 */ datePanelMonthChange: 'Control.datePanelMonthChange',
        /** 日期面板展示的年份变化 */ datePanelYearChange: 'Control.datePanelYearChange',
        /** 日期销毁 */ dateDestroy: 'Control.dateDestroy',
        /** 时间面板展示隐藏变换 */ timePanelOpenChange: 'Control.timePanelOpenChange',
        /** 时间改变 */ timeChange: 'Control.timeChange',
        /** 时间轴拖动结束 */ timeLineChange: 'Control.timeLineChange',
        /** 时间轴图片列表面板 */ timeLinePanelOpenChange: 'Control.timeLinePanelOpenChange',
        /** 时间轴控件销毁 */ timeLineDestroy: 'Control.timeLineDestroy',
        /** 控件不支持当前播放类型（仅提示，控件仍会渲染） */ unsupportedPlayType: 'Control.unsupportedPlayType',
        /** 主题控件挂载前 切换新的主题也会触发，如果想首次获取需要在 onInitializing 回调中进行监听 */ beforeMountControls: 'Control.beforeMountControls',
        /** 主题控件挂载完成, 切换新的主题也会触发，如果想首次获取需要在 onInitializing 回调中进行监听 */ mountedControls: 'Control.mountedControls',
        /** 主题控件卸载前, 已有控件卸载时才可触发 */ beforeUnmountControls: 'Control.beforeUnmountControls',
        /** 主题控件卸载完成, 已有控件卸载时才可触发 */ unmountedControls: 'Control.unmountedControls',
        /** 封面控件销毁 */ posterDestroy: 'Control.posterDestroy',
        /** 加载控件销毁 */ loadingDestroy: 'Control.loadingDestroy',
        /** 消息控件销毁 */ messageDestroy: 'Control.messageDestroy',
        /** 播放器内容区域销毁 */ contentDestroy: 'Control.contentDestroy',
        /** 播放器内容区域重新渲染 */ contentRerender: 'Control.contentRerender'
    }),
    /**
   * 主题控件相关
   */ theme: {
        /** 销毁前 */ beforeDestroy: 'Theme.beforeDestroy',
        /** 销毁后 */ destroyed: 'Theme.destroyed',
        /** 移动端扩展销毁 */ mobileExtendDestroy: 'Theme.mobileExtendDestroy',
        /** 回放页底部销毁 */ recFooterDestroy: 'Theme.recFooterDestroy'
    },
    message: 'message',
    http: {
        getDeviceCapacity: 'getDeviceCapacity',
        getDeviceInfo: 'getDeviceInfo',
        getDeviceSupportQuality: 'getDeviceSupportQuality',
        getEzopenUrl: 'getEzopenUrl',
        queryVoiceList: 'queryVoiceList',
        sendVoiceOnce: 'sendVoiceOnce',
        sendVoice: 'sendVoice',
        postDevicePtzMirror: 'postDevicePtzMirror',
        getRecordMonth: 'getRecordMonth',
        getAppKey: 'getAppKey',
        getDeviceList: 'getDeviceList',
        setVideoLevel: 'setVideoLevel',
        getCloudInfo: 'getCloudInfo',
        getCloudUploadUrl: 'getCloudUploadUrl',
        getStreamAddressList: 'getStreamAddressList',
        getCloudRecordTimes: 'getCloudRecordTimes',
        getCloudTimes: 'getCloudTimes',
        getLocalRecTimes: 'getLocalRecTimes',
        getAlarmList: 'getAlarmList',
        captureSave: 'captureSave',
        createCaptureTask: 'createCaptureTask',
        getSpaceList: 'getSpaceList',
        getAddress: 'getAddress',
        getCDNLiveAddress: 'getCDNLiveAddress',
        getCDNRecordAddress: 'getCDNRecordAddress',
        getStreamInterruptInfo: 'getStreamInterruptInfo'
    }
};

export { CLEAR_TIMER_HEADER_FOOTER_ANIMATION, CONTROL_INIT_EVENTS, DATE_PICKER_ICON_WIDTH, DEVICE_INFO_GROUP, DISPLAY_MORE_MAX_DEPTH, EVENTS, FOOTER_MORE_GROUP, MOBILE_EXTENDS, PAUSE_DISABLED_BTN, PLAY_TYPES, PREFIX_CLASS, REC_BOTTOM_GROUP, REC_GROUP, THEME_PROPS, THEME_SCALE_MODE_TYPE, VIDEO_LEVEL, VIDEO_LEVEL_NAME };
