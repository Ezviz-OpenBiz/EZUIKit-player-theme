/*
* @ezuikit/player-theme v3.3.0-beta.4
* Copyright (c) 2026-12-30 11:18:32 Ezviz-OpenBiz
* Released under the MIT License.
*/
'use strict';

var EventEmitter = require('eventemitter3');
var utilsTools = require('@ezuikit/utils-tools');
var Picker = require('@skax/picker');
var delegate = require('@skax/delegate');
var deepmerge = require('deepmerge');
var screenfull = require('screenfull');
var I18n = require('@ezuikit/utils-i18n');
var Logger = require('@ezuikit/utils-logger');
var Zoom$1 = require('@ezuikit/control-zoom');
var controlPtz = require('@ezuikit/control-ptz');
var BroadcastPanel = require('@ezuikit/control-broadcast');
var AIChatPanel = require('@ezuikit/control-aichat');
var RecListModal = require('@ezuikit/control-rec-list-modal');
var controlDatePicker = require('@ezuikit/control-date-picker');
var controlTimeLine = require('@ezuikit/control-time-line');
var SegmentProgress = require('@ezuikit/control-segment-progress');

function _extends$E() {
    _extends$E = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$E.apply(this, arguments);
}
/**
 * 播放器的类名前缀
 */ var PREFIX_CLASS = 'ezplayer';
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
   */ control: _extends$E({}, CONTROL_INIT_EVENTS, {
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

function getLocale(locales, language) {
    if (language === void 0) language = 'zh';
    return (locales == null ? void 0 : locales[language]) || (locales == null ? void 0 : locales['zh']) || {};
}

function _defineProperties$b(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$b(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$b(Constructor.prototype, protoProps);
    return Constructor;
}
function _extends$D() {
    _extends$D = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$D.apply(this, arguments);
}
function _inherits$A(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$A(subClass, superClass);
}
function _set_prototype_of$A(o, p) {
    _set_prototype_of$A = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$A(o, p);
}
function _type_of$d(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/**
 * 控件基类
 * @category Control
 * @example
 * ```ts
 * // 创建控件
 * class MyControl extends Control {}
 *
 * // 使用控件
 * const myControl = new MyControl({})
 * ```
 */ var Control = /*#__PURE__*/ function(EventEmitter) {
    _inherits$A(Control, EventEmitter);
    function Control(options) {
        var _this;
        var _this___options;
        _this = EventEmitter.call(this) || this, /** 具体语言对应的值 */ _this.locale = null, _this.__options = {}, _this._disabled = false, _this._active = false, _this._camelCaseName = '', /** click 监听引用，销毁时需显式移除 */ _this._onClickHandler = null;
        _this.__options = options;
        _this.locale = getLocale(_this.__options.locales, _this.__options.language);
        _this._camelCaseName = _this.__options.classNameSuffix ? _this.__options.classNameSuffix.replace(/[-_\s]+(.)?/g, function(_, c) {
            return c ? c.toUpperCase() : '';
        }).replace(/^(.)/, function(first) {
            return first.toLowerCase();
        }) : '';
        _this.$container = document.createElement(options.tagName || 'span');
        _this.$container.classList.add("" + PREFIX_CLASS + "-control"); // 默认隐藏
        if ((options == null ? void 0 : options.controlType) === 'text') {
            _this.$container.classList.add("" + PREFIX_CLASS + "-control-text");
        } else if ((options == null ? void 0 : options.controlType) === 'block') {
            _this.$container.classList.add("" + PREFIX_CLASS + "-control-block"); // 块
        } else {
            _this.$container.classList.add("" + PREFIX_CLASS + "-control-btn"); // 默认隐藏
        }
        if (options == null ? void 0 : options.classNameSuffix) {
            // prettier-ignore
            _this.$container.classList.add(PREFIX_CLASS + "-control-" + (options == null ? void 0 : options.classNameSuffix));
        }
        if (options == null ? void 0 : options.className) {
            _this.$container.classList.add(options.className);
        }
        if (options.getPopupContainer) {
            _this.$popupContainer = options.getPopupContainer == null ? void 0 : options.getPopupContainer.call(options);
        } else {
            _this.$popupContainer = document.body;
        }
        _this.$popupContainer.appendChild(_this.$container);
        _this._onDBlClick = _this._onDBlClick.bind(_this);
        _this._onClick();
        if (((_this___options = _this.__options) == null ? void 0 : _this___options.controlType) !== 'block') _this.$container.addEventListener('dblclick', _this._onDBlClick);
        return _this;
    }
    var _proto = Control.prototype;
    /**
   * 重置整个控件
   */ _proto.reset = function reset(hide) {
        if (this._camelCaseName) {
            this.emit("Control." + this._camelCaseName + "Reset", hide);
        }
    };
    /**
   * 重置控件挂载节点
   * @param popupContainer 重新挂载的节点
   * @param append 添加的方式， 默认 append
   * @param element 当 append = before 时 需要 element, 插入 element 前
   *
   * |     prepend   |    append       |
   * |:-------------:|:---------------:|
   * | 插入第一个位置 |    追加在末尾    |
   */ _proto.resetPopupContainer = function resetPopupContainer(popupContainer, append, element) {
        // destroy() 后 $container 已被置空，不再允许重新挂载
        if (!this.$container) return;
        if (popupContainer !== this.$popupContainer) {
            if (this.$popupContainer.contains(this.$container)) {
                this.$popupContainer.removeChild(this.$container);
            }
            this.$popupContainer = popupContainer;
            if (append === 'prepend') {
                // https://caniuse.com/?search=prepend
                this.$popupContainer.prepend(this.$container);
            } else if (append === 'before') {
                if (element) {
                    this.$popupContainer.insertBefore(this.$container, element);
                }
            } else {
                this.$popupContainer.appendChild(this.$container);
            }
            if (this._camelCaseName) {
                this.emit("Control." + this._camelCaseName + "ResetContainer", this.__options.classNameSuffix, popupContainer);
            }
        }
    };
    /**
   * 隐藏整个控件
   */ _proto.hide = function hide() {
        if (this.$container) {
            this.$container.style.display = 'none';
            this.$container.classList.add("" + PREFIX_CLASS + "-hide");
        }
    };
    /**
   * 销毁控件
   */ _proto.destroy = function destroy() {
        var _this___options, _this_$container, _this_$container_remove, _this_$container1;
        if (this._camelCaseName) {
            this.emit("Control." + this._camelCaseName + "Destroy");
        }
        // 用可选链与下面的 click 解绑保持一致：destroy() 之后 $container 会被置空，
        // 重复 destroy（例如主题卸载控件后调用方又手动销毁一次）不应抛错
        if (((_this___options = this.__options) == null ? void 0 : _this___options.controlType) !== 'block') (_this_$container = this.$container) == null ? void 0 : _this_$container.removeEventListener('dblclick', this._onDBlClick);
        // 移除 click 监听
        if (this._onClickHandler) {
            var _this_$container2;
            (_this_$container2 = this.$container) == null ? void 0 : _this_$container2.removeEventListener('click', this._onClickHandler);
            this._onClickHandler = null;
        }
        this._active = false;
        this.removeAllListeners();
        (_this_$container1 = this.$container) == null ? void 0 : (_this_$container_remove = _this_$container1.remove) == null ? void 0 : _this_$container_remove.call(_this_$container1);
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        this.$container = null;
    };
    _proto._updateDisabledState = function _updateDisabledState(disabled) {
        if (disabled) {
            var _this_$container;
            (_this_$container = this.$container) == null ? void 0 : _this_$container.classList.add("" + PREFIX_CLASS + "-disabled");
        } else {
            var _this_$container1;
            (_this_$container1 = this.$container) == null ? void 0 : _this_$container1.classList.remove("" + PREFIX_CLASS + "-disabled");
        }
    };
    _proto._updateActiveState = function _updateActiveState(active) {
        if (active) {
            var _this_$container;
            (_this_$container = this.$container) == null ? void 0 : _this_$container.classList.add("" + PREFIX_CLASS + "-active");
        } else {
            var _this_$container1;
            (_this_$container1 = this.$container) == null ? void 0 : _this_$container1.classList.remove("" + PREFIX_CLASS + "-active");
        }
    };
    /**
   * 当点击 Control 时 触发子类的 _onControlClick
   */ _proto._onClick = function _onClick() {
        var _this = this;
        // 使用具名 handler 便于在 destroy 时精确移除，避免匿名监听残留
        this._onClickHandler = function(e) {
            var _this_$container;
            // prettier-ignore
            if (!((_this_$container = _this.$container) == null ? void 0 : _this_$container.classList.contains("" + PREFIX_CLASS + "-disabled"))) {
                // _onControlClick 来源自子类中
                _this._onControlClick == null ? void 0 : _this._onControlClick.call(_this, e);
            }
        };
        this.$container.addEventListener('click', this._onClickHandler);
    };
    _proto._onDBlClick = function _onDBlClick(e) {
        e.stopPropagation();
        e.preventDefault();
    };
    /**
   * 点击 Control 控件触发
   * @param {Event} e
   * @returns {void}
   */ _proto._onControlClick = function _onControlClick(e) {
        // 这是一个空函数， 子类可以实现重新改方法
        this.__options.onClick == null ? void 0 : this.__options.onClick.call(this.__options, e);
    };
    /**
   * 更新控件配置
   *
   * 播放地址、鉴权信息等运行期配置变化后，主题会遍历所有控件调用本方法。
   * 需要响应配置变化的控件在子类中覆盖实现；默认将传入的普通对象增量合并到内部配置，
   * 数组等非对象参数（例如 `Select.updateOptions(list)`）由子类自行处理。
   * @param options 控件配置增量
   */ _proto.updateOptions = function updateOptions(options) {
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$d(options)) !== 'object' || Array.isArray(options)) return;
        var next = _extends$D({}, this.__options, options);
        if (options.props && _type_of$d(options.props) === 'object') {
            next.props = _extends$D({}, this.__options.props || {}, options.props);
        } else if (options.urlInfo !== undefined) {
            var props = _extends$D({}, this.__options.props || {}, {
                urlInfo: options.urlInfo
            });
            next.props = props;
        }
        this.__options = next;
    };
    /**
   * 判断某个播放类型是否被本控件支持
   *
   * @param playType 播放类型；传空串（无法从地址判定）时一律返回 `true`，避免误报
   * @returns 是否支持
   * @since 3.1.7
   */ Control.supportsPlayType = function supportsPlayType(playType) {
        if (!playType) return true;
        return this.supportedPlayTypes.includes(playType);
    };
    _create_class$b(Control, [
        {
            key: "active",
            get: /**
   * 是否激活
   */ function get() {
                return this._active;
            },
            set: function set(active) {
                if (this._disabled && !this._active) {
                    // 不允许禁用情况下激活
                    return;
                }
                this._active = active;
                this._updateActiveState(active);
            }
        },
        {
            key: "disabled",
            get: /**
   * 是否禁用
   */ function get() {
                return this._disabled;
            },
            set: function set(disabled) {
                this._disabled = disabled;
                this._updateDisabledState(disabled);
            }
        }
    ]);
    return Control;
}(EventEmitter);
/**
   * 该控件支持的播放类型，默认全支持
   *
   * 子类用 `static supportedPlayTypes = [...]` 覆盖来收窄范围。声明是**静态**的，
   * 因为渲染层需要在不实例化控件的前提下就能读到（`Controls[iconId].supportedPlayTypes`）。
   *
   * 渲染时会拿 `theme.playType` 与此比对，不匹配只发警告与 `Control.unsupportedPlayType`
   * 事件，**不阻止渲染**，控件照常创建、照常可交互，行为是否生效由 SDK 层与设备能力决定。
   *
   * @since 3.1.7
   * @example
   * ```ts
   * class MyControl extends Control {
   *   // 只在云存储回放下有意义
   *   static supportedPlayTypes: ThemePlayType[] = ['cloudRec'];
   * }
   * ```
   */ Control.supportedPlayTypes = [].concat(PLAY_TYPES);

function _extends$C() {
    _extends$C = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$C.apply(this, arguments);
}
function _inherits$z(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$z(subClass, superClass);
}
function _set_prototype_of$z(o, p) {
    _set_prototype_of$z = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$z(o, p);
}
var LOADING_DEFAULT_OPTIONS = {};
/**
 * 加载动画控件
 * @category Control
 */ var Loading = /*#__PURE__*/ function(Control) {
    _inherits$z(Loading, Control);
    function Loading(options) {
        if (options === void 0) options = {};
        var _this;
        _this = Control.call(this, Object.assign({}, LOADING_DEFAULT_OPTIONS, _extends$C({}, options, {
            tagName: 'div',
            controlType: 'block',
            classNameSuffix: 'loading'
        }))) || this;
        _this._options = Object.assign({}, options);
        _this.$container.classList.add("" + PREFIX_CLASS + "-loading", "" + PREFIX_CLASS + "-hide"); // 默认隐藏
        _this._html();
        return _this;
    }
    var _proto = Loading.prototype;
    _proto._html = function _html() {
        if (typeof this._options.render === 'function') {
            this.$container.innerHTML = this._options.render();
        } else {
            var _this_locale;
            this.$container.innerHTML = '\n          <span class="' + PREFIX_CLASS + "-loading-dot " + PREFIX_CLASS + '-loading-dot-load">\n            <i class="' + PREFIX_CLASS + '-loading-dot-item"></i>\n            <i class="' + PREFIX_CLASS + '-loading-dot-item"></i>\n            <i class="' + PREFIX_CLASS + '-loading-dot-item"></i>\n            <i class="' + PREFIX_CLASS + '-loading-dot-item"></i>\n          </span>\n        <div class="' + PREFIX_CLASS + '-loading-text">' + utilsTools.escapeHtml(((_this_locale = this.locale) == null ? void 0 : _this_locale.LOADING) || 'loading...') + "</div>\n        ";
        }
    };
    /**
   * 动画展示
   *
   * @remarks `html` 会原样写入 `innerHTML`，**不做转义**，仅接受可信内容。
   * @param html 自定义动画内容, 如果不存在则使用默认动画
   */ _proto.show = function show(html) {
        // 控件销毁后不再访问已清空的 $container
        if (!this.$container) return;
        if (html) this.$container.innerHTML = html;
        // 初始化， 出流再等待中（回放出流结束不包括）
        this.$container.style.display = 'flex';
        this.$container.classList.remove("" + PREFIX_CLASS + "-hide");
        this.$popupContainer.classList.add("" + PREFIX_CLASS + "-has-loading");
    };
    /**
   * 隐藏动画
   */ _proto.hide = function hide() {
        Control.prototype.hide.call(this);
        this.$popupContainer.classList.remove("" + PREFIX_CLASS + "-has-loading");
    };
    return Loading;
}(Control);

function _extends$B() {
    _extends$B = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$B.apply(this, arguments);
}
function _inherits$y(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$y(subClass, superClass);
}
function _set_prototype_of$y(o, p) {
    _set_prototype_of$y = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$y(o, p);
}
// 不放在服务器上 是因为有可能http加载失败
// prettier-ignore
var DEFAULT_POSTER = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD//gAfQ29tcHJlc3NlZCBieSBqcGVnLXJlY29tcHJlc3P/2wCEAAkJCQkJCQoLCwoODw0PDhQSERESFB4WFxYXFh4uHSEdHSEdLikxKCUoMSlJOTMzOUlUR0NHVGZbW2aBeoGoqOIBCQkJCQkJCgsLCg4PDQ8OFBIRERIUHhYXFhcWHi4dIR0dIR0uKTEoJSgxKUk5MzM5SVRHQ0dUZltbZoF6gaio4v/CABEIA/0HHgMBIgACEQEDEQH/xAAZAAEBAQEBAQAAAAAAAAAAAAAAAQIEAwf/2gAIAQEAAAAA+WgAgAQAACTxAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHUAEACAAAE8YAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAdQBAAgAAAPPzAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOoCABAAAAGfEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA6ggAIAAAATxgAAAAAAAAAAAAAAAAAAAAAAAAAAAAADqIACAAAACPLIAAAAAAAAAAAAAAAAAAAAAAAAAAAAADqgAIAAAAEMeYAAAAAAAAAAAAAAAAAAAAAAAAAAAAADpACAAAABAz5AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOkAgAAAAQCeUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA6QIAAAAEAHjAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOkIAAAAEAEeeQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOkQAAAAQAQYwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB0oAAAAIAIDGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOgAAAAIAIBnzAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA6AAAACACAGfMAAAAAAAAAAAAAAAAAAAAAAAAAAAAADoAAAAgAgBE8wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOgAAAIAIAQTzAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA6AAACACACBPMAAAAAAAAAAAAAAAAAAAAAAAAAAAAADoAAAgAgAgE8wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOgAAIAIAIAZwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB0AAEAEAEAImAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOgABABACAEGcgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAdAAIAIAQAgMwCAAAAAAAAAAAAAAAAAAAAAAAAAAAAA6ABABACACBbAJEkAAAAAAAAAAAAAAAAAAAAAAAAAAAAdACACACAEDWjAEDMgAAAAAAAAAAAAAAAAAAAAAAAAAAAOgEAEAEAIGtoYBAJJAAAAAAAAAAAAAAAAAAAAAAAAAAAB0CACACAEBvREyEAgzAAAAAAAAAAAAAAAAAAAAAAAAAAADoQAQAQAgLuoJkICBc5AAAAAAAAAAAAAAAAAAAAAAAAAAAdEAEAIAQC+iAzBAIKkyAAAAAAAAAAAAAAAAAAAAAAAAAAB7gEAIAQA9ADAQEFQzAAAAAAAAAAAAAAAAAAAAAAAAAAAe4EAIAIAboCZEAgqDMAAAAAAAAAAAAAAAAAAAAAAAAAAD3CAEAEAJrYCSEAgqBMgAAAAAAAAAAAAAAAAAAAAAAAAAB7kAEAIARfQAmRAQLASQAAAAAAAAAAAAAAAAAAAAAAAAAAe8AEAIAQb0AjJAIKgIkAAAAAAAAAAAAAAAAAAAAAAAAAAPYAgBACCvQBEiAQVAQkAAAAAAAAAAAAAAAAAAAAAAAAAAPYCAEAIKa0AjJAQKgQMgAAAAAAAAAAAAAAAAAAAAAAAAAHsEAIAQKNaBCRAIKgIEgAAAAAAAAAAAAAAAAAAAAAAAAAD2IAIAQUR6UQMkBBUBASAAAAAAAAAAAAAAAAAAAAAAAAAAPaACAEFEL6CBIgEFQICIAAAAAAAAAAAAAAAAAAAAAAAAAA9QCAEFEDWyCIgEFQECEAAAAAAAAAAAAAAAAAAAAAAAAAAeoEAIKIBraCIQECwEBCAAAAAAAAAAAAAAAAAAAAAAAAAAPUIAQUIA1tBEQCCoCBBAAAAAAAAAAAAAAAAAAAAAAAAAAHqQAgoQBGthEQCCoCBAgAAAAAAAAAAAAAAAAAAAAAAAAAD1gBBQgBDWyEIBBUCAgQAAAAAAAAAAAAAAAAAAAAAAAAAB6AEFEAIF9IEQCCoCBAgAAAAAAAAAAAAAAAAAAAAAAAAAB6AQUQAgD0CEBAsBAQIAAAAAAAAAAAAAAAAAAAAAAAAAAegQUQAgCPSkIBBUCAgQAAAAAAAAAAAAAAAAAAAAAAAAAAehBRACAINbQgEFQECAgAAAAAAAAAAAAAAAAAAAAAAAAAA9IKEAQAgXYQECwEBAgAAAAAAAAAAAAAAAAAAAAAAAAAAbKEAQAgDWiAQVAQIEAAAAAAAAAAAAAAAAAAAAAAAAAABuhAEAIAi+iAQVAQICAAAAAAAAAAAAAAAAAAAAAAAAAAA9BACAIAgb1AIKgQECAAAAAAAAAAAAAAAAAAAAAAAAAAAeiAEAQBALsCCoCBAQAAAAAAAAAAAAAAAAAAAAAAAAAADYBAEAIAXYQLAQECAAAAAAAAAAAAAAAAAAAAAAAAAAANgQBACAA1oQVAQIEAAAAAAAAAAAAAAAAAAAAAAAAAAANhAEAIAAXaCoCBAQAAAAAAAAAAAAAAAAAAAAAAAAAAA2QAgCAAAugsBAQIAAAAAAAAAAAAAAAAAAAAAAAAAW6qkSSwAgCAAAFtVAQIEAAAAAAAAAAAAAAAAAAAAAAAADWta1SgDlAQBAAAALdQEBBAAAAAAAAAAAAAAAAAAAAAAAAF1vdUFAHKCAIAAAAFqkBCAAAAAAAAAAAAAAAAAAAAAAAANem6CgoByiAEAAAAAKAQAAAAAAAAAAAAAAAAAAAAAAABdetFCgoByoAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABd+ihQUFAcgBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADfpSgoUFAcgEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANemgUKCgoHGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAu/QBQUFBQcYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAF9dAChQUFBxgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA160AKCgoKHGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG/SgAUKCgocYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA9NqABQUFBRxgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALvZQAFBQoKOMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC72FAAUKCgpxgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAemqFAAUFCgpxgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA3soUABQoKCuMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANegoUABQUKCuMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAX0oUKAAoUFBeMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAu6oUUABQUKByAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG9FChQAFCgoOQAAAAAAAAAAAAAAAAAAAAAAAAAAAAABrYUKKAAoKChyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAXahRQoAChQUOQAAAAAAAAAAAAAAAAAAAAAAAAAAAAADdKKFCgAUFBRyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAuxQooUABQoKOQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGtBRQoUACgoKcgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAXSihRQoACgoU5AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA2UKKFCgAUFBXIAAAAAAAAAAAAAAAAAAAAAAAAAAAAALtFFCihQAFBQrkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGtIoUUKFAAUKC8gAAAAAAAAAAAAAAAAAAAAAAAAAAAABdKiihRQoACgoXkAAAAAAAAAAAAAAAAAAAAAAAAAAAAALpSUKKFCgAKFBygAAAAAAAAAAAAAAAAAAAAAAAAAAAAGqVFFCihQAFBQ5QAAAAAAAAAAAAAAAAAAAAAAAAAAAADYpFFFChQAFChygAAAAAAAAAAAAAAAAAAAAAAAAAAAALaKihRQooACgo5QAAAAAAAAAAAAAAAAAAAAAAAAAAAAFtCoooUUKAAoUcoAAAAAAAAAAAAAAAAAAAAAAAAAAAADRRUUKKFCgAUFOUAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0oVFFCihQAFCnKAAAAAAAAAAAAAAAAAAAAAAAAAAAABaKKihRQoUACgrlAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtCioooUUKAAoLygAAAAAAAAAAAAAAAAAAAAAAAAAAAAVRRUUKKFCgAUF5QAAAAAAAAAAAAAAAAAAAAAAAAAAAAKUUVFFCihQAFBzAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUooqKFFChQAFDmAAAAAAAAAAAAAAAAAAAAAAAAAAAAAoooqKKFFCgAKHMAAAAAAAAAAAAAAAAAAAAAAAAAAAABRRRSUKKFCgAKOYAAAAAAAAAAAAAAAAAAAAAAAAAAAABRRRUUUKKFAAUcwAAAAAAAAAAAAAAAAAAAAAAAAAAAACiiikUUUKFAAU5gAAAAAAAAAAAAAAAAAAAAAAAAAAAACiiioooUKKAApzAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFFFFIooUUKAArmAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFFFFRQooUKABXMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKKKFRRQooUABeYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKKKKihRQoUABzgAAAAAAAAAAAAAAAAAAAAAAAAAAAABRQoqKKFFCgAOcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFFFFRQooUKABzgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAoUUVFFCihQAOcAAAAAAAAAAAAAAAAAAAAAAAAAAAAACiiiooUUKFABzgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUKKKiihRQoAOcAAAAAAAAAAAAAAAAAAAAAAAAAAAAABRRRSUKKFCgBzgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFFFFRRQooUAOcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAooopFFFChQBzgAAAAAAAAAAAAAAAAAAAAAAAAAAAAACiiioooUKKAOcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUUUUiihRQoBzgAAAAAAAAAAAAAAAAAAAAAAAAAAAAABRRRUUKKFCgOcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKKKFRRQooUBzgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAoooqKFFChQOcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFFCioooUUKBzgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUUUVFCihQoOcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAChRRUUUKKFBzgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKKKKihRQoUOcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAoooqKKFFChzgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFFFFJQooUKOcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUUUBQBQKH/xAAXAQEBAQEAAAAAAAAAAAAAAAAAAQID/9oACAECEAAAAOoCAASAAAAAAAAAAAAAAANgQAAyAAAAAAAAAAAAAAA2EAACQAAAAAAAAAAAAAADZAAAJAAAAAAAAAAAAAAANwAAAZAAAAAAAAAAAAAAA0AAAJAAAAAAAAAAAAAAANAAAIQAAAAAAAAAAAAAADQAAIEAAAAAAAAAAAAAAA0AAIBAAAAAAAAAAAAAAANAAIAQAAAAAAAAAAAAAADQAIAEAAAAAAAAAAAAAAA0AIAAIAAAAAAAAAAAAAANAIABSBAAAAAAAAAAAAAANAQAFEsBAAAAAAAAAAAAAA0EABNBAIAAAAAAAAAAAAADRAARoJYEAAAAAAAAAAAAAAoAELqBAQAAAAAAAAAAAAACgAgtCAgAAAAAAAAAAAAACgCLDQICAAAAAAAAAAAAAAKAiwNBAQAAAAAAAAAAAAAAoIsA0ECAAAAAAAAAAAAAACiLADQgIAAAAAAAAAAAAAAKiwANEBAAAAAAAAAAAAAAAAAC1AgAAAAAAAAAAAAAAAAAtgIAAAAAAAAAAAAAAAAAFBAAAAAAAAAAAAAAAAAAKEAAAAAAAAAAAAAAAAAAUgAAAAAAAAAAAAAAAAAAsAAAAAAAAAAAAAAtKMAAAAAAAAAAAAAAAAAaoFOYAAAAAAAAAAAAAAAAtoBTmAAAAAAAAAAAAAAAAaFAK5gAAAAAAAAAAAAAAAWgoBeYAAAAAAAAAAAAAAALQKAXmAAAAAAAAAAAAAAAFoBQDAAAAAAAAAAAAAAAAtAFAMAAAAAAAAAAAAAAAFUAKAwAAAAAAAAAAAAAAAUoAoDAAAAAAAAAAAAAAACigBQMAAAAAAAAAAAAAAAUFAFAwAAAAAAAAAAAAAABQUAKDAAAAAAAAAAAAAAACgoAoMAAAAAAAAAAAAAAAKCgBQwAAAAAAAAAAAAAAAUFAFDAAAAAAAAAAAAAAABQUAKMAAAAAAAAAAAAAAACgoAUwAAAAAAAAAAAAAAAFBQBTAAAAAAAAAAAAAAAAUFACsAAAAAAAAAAAAAAAAoKAKwAAAAAAAAAAAAAAACgoAXAAAAAAAAAAAAAAAAWUFAFwAAAAAAAAAAAAAAABQUAMgAAAAAAAAAAAAAAAsoKAMgAAAAAAAAAAAAAAAKCgDIAAAAAAAAAAAAAAABQUAyAAAAAAAAAAAAAAAAUFAMgAAAAAAAAAAAAAAACgoDIAAAAAAAAAAAAAAAAoKAyAAAAAAAAAAAAAAAAFBQMgAAAAAAAAAAAAAAAAoKDIAAAAAAAAAAAAAAAAKCgyAAAAAAAAAAAAAAAABQUMgAAAAAAAAAAAAAAAAUFDIAAAAAAAAAAAAAAAAAoD//EABYBAQEBAAAAAAAAAAAAAAAAAAABAv/aAAgBAxAAAADAAoigoAAAAAAAAAAAAAADIBSKAoAAAAAAAAAAAAAADIFIoAoAAAAAAAAAAAAAADIUigAUAAAAAAAAAAAAAADJSKAAUAAAAAAAAAAAAAADNIoAAoAAAAAAAAAAAAAACIUAAoAAAAAAAAAAAAAAAyUAApKAAAAAAAAAAAAAAAzQABUUAAAAAAAAAAAAAAAgABUUAAAAAAAAAAAAAAAIABUUAAAAAAAAAAAAAAACABUUAAAAAAAAAAAAAAAAgBUUBAoAAAAAAAAAAAAAAgFJQEBQAAAAAAAAAAAAAAgUlAJKFAAAAAAAAAAAAAACCooBIooAAAAAAAAAAAAAAIqKAGVCgAAAAAAAAAAAAAAIoAIBQAAAAAAAAAAAAAAIoACAoAAAAAAAAAAAAAAAAAM0KAAAAAAAAAAAAAAAAACBQAAAAAAAAAAAAAAAAAIKAAAAAAAAAAAAAAAAAAgoAAAAAAAAAAAAAAAAACFAAAAAAAAAAAAAAAAAAEUAAAAAAAAAAAAAAAAAASgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAloAAAAAAAAAAAAAAAAEQA0AAAAAAAAAAAAAAAAEgANAAAAAAAAAAAAAAAAElgANAAAAAAAAAAAAAAAAIlQANAAAAAAAAAAAAAAAAgSwANAAAAAAAAAAAAAAABASoANAAAAAAAAAAAAAAACAJYANAAAAAAAAAAAAAAABAIsANAAAAAAAAAAAAAAAEsASoA0AAAAAAAAAAAAAAAJYAlgDQAAAAAAAAAAAAAAAIAlQDQAAAAAAAAAAAAAAASwBLANAAAAAAAAAAAAAAAAQBKgNAAAAAAAAAAAAAAAAlgCWA0AAAAAAAAAAAAAAAAQCVA0AAAAAAAAAAAAAAABLAEsDQAAAAAAAAAAAAAAAAgEqDQAAAAAAAAAAAAAAACWAJYNAAAAAAAAAAAAAAAAEsAlQ0AAAAAAAAAAAAAAAASwBLDQAAAAAAAAAAAAAAAAlgEWNAAAAAAAAAAAAAAAACWAJU0AAAAAAAAAAAAAAAAEsASzQAAAAAAAAAAAAAAAAEASqAAAAAAAAAAAAAAAACWAJaAAAAAAAAAAAAAAAAAgCWgAAAAAAAAAAAAAAAASwBNAAAAAAAAAAAAAAAAACATQAAAAAAAAAAAAAAAACWAKAAAAAAAAAAAAAAAAAEAoAAAAAAAAAAAAAAAABLAKAAAAAAAAAAAAAAAAAJYCgAAAAAAAAAAAAAAAACWAoAAAAAAAAAAAAAAAAASwKAAAAAAAAAAAAAAAAAAg//EACgQAAEEAQIFBAMBAAAAAAAAAAEAAhFwMTBREhNAQYADECBQIWBh0P/aAAgBAQABPwD5QPeAoC/HURoOEi5SINyPFyOEi5Tcjs3I+5HYPmScm5HZuR1yOuR2Lkdi5Di5Di5Di5Di5Di5DchuR3vBUFQbdgrhRAnQgKFBtYNUAe51ItINJQAHRxZ4b8j0JFlgSgI+Z6IiyQJQEaB6MiyAI60ixgI0TbTRpHpjYY+iNhNGkbkPUmwG3IMaR8vRnSNtNzcjc3I3NyNzcjc3IM+ZIxcjbkFyi5AYuVpuWZuQGLlBuUG5QVNYQdlwO2XLcuU5co7rlHdcr+rlHdco7rlO3C5blwO2XC7Y/UzVQBPZD0yh6Q3QY3ZQB2+4BqUMcUPTHcoNA7ffypp8NJQYO6AA/RZUqVKlTSwYSg0C4Qw90ABcIYSgALhAJQaBcQZvcQEoNi4g2UBFxNbvcYbvcbWxcbRFxgXG0XGBcYE3IBFxgXGB5jgXGLkFxi5B5jjzHFyDzHFyD/AKp0pUqVKlSpUqVKlSpUqVK//EAB0RAAMAAgIDAAAAAAAAAAAAAAABEWBwEpCAoLD/2gAIAQIBAT8A30/QDhCeJ8zFLca7Hl0RQhCIiIjijjk8Jl8JuCfXf//EABoRAAICAwAAAAAAAAAAAAAAAAARAaAQYLD/2gAIAQMBAT8AtfzYjYxjyx7Q+5f/AP/Z";
var POSTER_OPTIONS = {
    poster: DEFAULT_POSTER
};
/**
 * 封面控件
 * @category Control
 */ var Poster = /*#__PURE__*/ function(Control) {
    _inherits$y(Poster, Control);
    function Poster(options) {
        if (options === void 0) options = {};
        var _this;
        _this = Control.call(this, Object.assign({}, POSTER_OPTIONS, _extends$B({}, options, {
            tagName: 'div',
            controlType: 'block',
            classNameSuffix: 'poster'
        }))) || this;
        _this._options = Object.assign({}, POSTER_OPTIONS, options);
        _this.$container.classList.add("" + PREFIX_CLASS + "-poster", "" + PREFIX_CLASS + "-hide");
        _this._imgLoadErrorEvent = _this._imgLoadErrorEvent.bind(_this);
        if (_this._options.poster) {
            _this.setPoster(_this._options.poster);
        }
        return _this;
    }
    var _proto = Poster.prototype;
    /**
   * 封面图片加载失败
   * @param error
   */ _proto._imgLoadErrorEvent = function _imgLoadErrorEvent(error) {
        var _error_target;
        // 封面加载失败， 一般只有自定义封面会出现这种情况
        // 这里不做img src重置处理  防止无限循环
        this._options.onLoadImgError == null ? void 0 : this._options.onLoadImgError.call(this._options, ((_error_target = error.target) == null ? void 0 : _error_target.getAttribute('src')) || '');
    };
    /**
   * 设置封面 这里不对 poster 进行缓存，如果有值优先使用，如果没有值优先使用 初始化传入的值
   * @param {string} poster 封面地址或 base64 数据
   */ _proto.setPoster = function setPoster(poster) {
        // 控件销毁后不再访问已清空的 $container
        if (!this.$container) return;
        poster = poster != null ? poster : this._options.poster;
        // 空值一律清空。原先只判 `=== ''`，poster 为 undefined 时会渲染出
        // `<img src="undefined">`，浏览器会去请求 ./undefined 再触发 error 回调
        if (!poster) {
            this.$container.replaceChildren();
            return;
        }
        // 用 DOM API 而不是拼 innerHTML：封面地址可能来自远程模板接口或业务动态传入，
        // 拼进 src="${poster}" 时 `x" onerror="...` 能闭合属性挂上事件处理器
        var $img = document.createElement('img');
        $img.className = "" + PREFIX_CLASS + "-poster-img";
        $img.src = poster;
        // eslint-disable-next-line @typescript-eslint/unbound-method
        $img.addEventListener('error', this._imgLoadErrorEvent);
        this.$container.replaceChildren($img);
    };
    /**
   * 展示封面 这里不对 poster 进行缓存， 如果有值优先使用， 如果没有值优先使用 初始化传入的值
   */ _proto.show = function show() {
        if (this.$container) {
            this.$container.style.display = 'flex';
            this.$container.classList.remove("" + PREFIX_CLASS + "-hide");
        }
    };
    /**
   * 隐藏封面
   */ _proto.hide = function hide() {
        var // eslint-disable-next-line @typescript-eslint/unbound-method
        _this_$container_querySelector, _this_$container;
        Control.prototype.hide.call(this);
        (_this_$container = this.$container) == null ? void 0 : (_this_$container_querySelector = _this_$container.querySelector("." + PREFIX_CLASS + "-poster-img")) == null ? void 0 : _this_$container_querySelector.removeEventListener('error', this._imgLoadErrorEvent);
    };
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        this.hide();
        Control.prototype.destroy.call(this);
    };
    return Poster;
}(Control);

var Icons = {
    /** 播放 */ play: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" focusable="false" aria-hidden="true" data-icon="play">\n      <rect x="6.5" y="5.5" rx="1.25" width="2.5" height="13"/>\n      <rect x="15" y="5.5" rx="1.25" width="2.5" height="13"/>\n    </svg>',
    /** 暂停 */ pause: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor"  focusable="false" aria-hidden="true" data-icon="pause"> <path d="M17.5 13.66L9.1 19.26C7.78 20.14 6 19.19 6 17.59L6 6.4C6 4.8 7.78 3.85 9.1 4.73L17.5 10.33C18.69 11.12 18.69 12.87 17.5 13.66Z" /></svg>',
    /** 音量 */ volume: function volume(prefix) {
        return '<svg  width="1em" height="1em" viewBox="0 0 24 24" stroke="currentColor" fill="none" focusable="false" aria-hidden="true" data-icon="volume">\n     	<path class="' + prefix + '-icon-volume-muted" d="M20.57 9.69L16.07 14.19" stroke-width="1.500000" stroke-linejoin="round" stroke-linecap="round"/>\n     	<path class="' + prefix + '-icon-volume-muted" d="M20.57 14.19L16.07 9.69" stroke-width="1.500000" stroke-linejoin="round" stroke-linecap="round"/>\n      <!-- 音低 -->\n      <path class="' + prefix + '-icon-volume-low" d="M15.53 15.97C16.69 15.25 17.49 13.75 17.49 12C17.49 10.25 16.69 8.75 15.53 8.02" stroke-width="1.500000" stroke-linejoin="round" stroke-linecap="round"/>\n     	<!-- 音高 -->\n      <path class="' + prefix + '-icon-volume-high" d="M18.5 19.06C20.31 17.5 21.49 14.93 21.49 12C21.49 9.07 20.31 6.48 18.49 4.93" stroke-width="1.500000" stroke-linejoin="round" stroke-linecap="round"/>\n     	<path d="M5.87 8.62L9.85 5.25C10.5 4.7 11.49 5.16 11.49 6.01L11.49 17.98C11.49 18.83 10.5 19.29 9.85 18.74L5.87 15.37" stroke-width="1.500000" stroke-linejoin="round" stroke-linecap="round"/>\n     	<path d="M5.87 15.37L3.49 15.37C2.94 15.37 2.49 14.92 2.49 14.37L2.49 9.62C2.49 9.07 2.94 8.62 3.49 8.62L5.87 8.62" stroke-width="1.500000" stroke-linejoin="round" stroke-linecap="round"/>\n    </svg>';
    },
    /** 全屏 */ mobileFullscreen: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" focusable="false" aria-hidden="true" data-icon="mobile-fullscreen">\n      <path d="M4 2.9082L11 2.9082C12.5188 2.9082 13.75 4.1394 13.75 5.6582L13.75 17.6582C13.75 19.177 12.5188 20.4082 11 20.4082L4 20.4082C2.4812 20.4082 1.25 19.177 1.25 17.6582L1.25 5.6582C1.25 4.1394 2.4812 2.9082 4 2.9082ZM4 4.4082L11 4.4082C11.6903 4.4082 12.25 4.9679 12.25 5.6582L12.25 17.6582C12.25 18.3485 11.6903 18.9082 11 18.9082L4 18.9082C3.30969 18.9082 2.75 18.3485 2.75 17.6582L2.75 5.6582C2.75 4.9679 3.30969 4.4082 4 4.4082ZM22.1511 18.3113C22.1511 19.3595 21.2467 20.1652 20.1509 20.2362L19.993 20.2413L15.2939 20.2413C14.8798 20.2413 14.5439 19.9055 14.5439 19.4913C14.5439 19.1116 14.8262 18.7979 15.1921 18.7482L15.2939 18.7413L19.993 18.7413C20.344 18.7413 20.5962 18.5592 20.6432 18.3732L20.6511 18.3113L20.6511 12.4895C20.6511 12.3048 20.4338 12.1042 20.1062 12.066L19.993 12.0594L15.2939 12.0594C14.8798 12.0594 14.5439 11.7238 14.5439 11.3094C14.5439 10.9298 14.8262 10.616 15.1921 10.5663L15.2939 10.5594L19.993 10.5594C21.1055 10.5594 22.0605 11.3175 22.145 12.3416L22.1511 12.4895L22.1511 18.3113ZM10.3225 16.1035C10.3225 15.6893 9.98669 15.3535 9.57251 15.3535L5.84644 15.3535L5.74463 15.3604C5.37854 15.41 5.09644 15.7239 5.09644 16.1035C5.09644 16.5177 5.43225 16.8535 5.84644 16.8535L9.57251 16.8535L9.67432 16.8467C10.0404 16.797 10.3225 16.4832 10.3225 16.1035Z" clip-rule="evenodd" fill-rule="evenodd"/>\n    </svg>',
    fullscreen: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" focusable="false" aria-hidden="true" data-icon="webFullscreen">\n  	<path d="M18.4009 2.40125L5.59972 2.40125C4.74849 2.39276 3.9297 2.72729 3.32788 3.32935C2.72607 3.9314 2.39188 4.75031 2.40062 5.6015L2.40062 18.4015C2.3922 19.2527 2.7267 20.0715 3.32874 20.6733C3.93079 21.2751 4.74969 21.6093 5.60091 21.6006L18.4009 21.6006C19.2519 21.609 20.0705 21.2747 20.6723 20.6729C21.2741 20.0711 21.6084 19.2525 21.6 18.4015L21.6 5.60034C21.6084 4.74933 21.2741 3.93073 20.6723 3.32892C20.0705 2.72711 19.2519 2.39282 18.4009 2.40125ZM18.401 20.3213C19.4246 20.3213 20.321 19.4249 20.321 18.4014L20.321 5.60022C20.321 4.5766 19.4246 3.68024 18.401 3.68024L5.59987 3.68024C4.57631 3.68024 3.67993 4.5766 3.67993 5.60022L3.67993 18.4014C3.67993 19.4249 4.57631 20.3213 5.59987 20.3213L18.401 20.3213ZM14.5599 5.27087L18.3997 5.27087L18.3997 5.27209C18.7849 5.27087 19.0405 5.52527 19.0405 5.91168L19.0405 9.75153C19.0405 10.1331 18.7849 10.3887 18.401 10.3911C18.0158 10.3887 17.7602 10.1331 17.7602 9.75153L17.7602 7.44763L14.0487 11.1591C13.9313 11.2808 13.7695 11.3494 13.6005 11.3494C13.4315 11.3494 13.2697 11.2808 13.1523 11.1591C13.0292 11.0428 12.9594 10.8809 12.9594 10.7115C12.9594 10.5421 13.0292 10.3802 13.1523 10.2639L16.8638 6.55005L14.5599 6.55005C14.1735 6.54883 13.9179 6.29443 13.9203 5.91046C13.9179 5.52411 14.1735 5.26971 14.5599 5.27087ZM10.594 12.6625L6.88254 16.3751L6.88254 14.0712C6.88254 13.686 6.62695 13.4304 6.24297 13.4304C5.85898 13.4304 5.60338 13.686 5.60219 14.0712L5.60219 17.9111C5.60219 18.2939 5.85898 18.5483 6.24297 18.5507L10.0828 18.5507C10.4668 18.5483 10.7224 18.2939 10.7224 17.9099C10.7224 17.5247 10.4668 17.2691 10.0816 17.2703L7.77771 17.2703L11.4904 13.5588C11.6133 13.4421 11.6829 13.2801 11.6829 13.1107C11.6829 12.9412 11.6133 12.7791 11.4904 12.6625C11.3737 12.5396 11.2117 12.47 11.0422 12.47C10.8727 12.47 10.7107 12.5396 10.594 12.6625Z" clip-rule="evenodd" fill-rule="evenodd"/>\n   </svg>',
    exitFullscreen: '\n  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" focusable="false" aria-hidden="true" data-icon="exitWebFullscreen">\n  	<path  d="M18.4009 2.40125L5.59978 2.40125C4.74855 2.39276 3.92976 2.72729 3.32794 3.32935C2.72614 3.9314 2.39194 4.75031 2.40068 5.6015L2.40068 18.4015C2.39226 19.2527 2.72676 20.0715 3.3288 20.6733C3.93085 21.2751 4.74976 21.6093 5.60097 21.6006L18.4009 21.6006C19.252 21.609 20.0706 21.2747 20.6723 20.6729C21.2741 20.0711 21.6085 19.2525 21.6 18.4015L21.6 5.60034C21.6085 4.74933 21.2741 3.93073 20.6723 3.32892C20.0706 2.72711 19.252 2.39282 18.4009 2.40125ZM18.4012 20.3212C19.4247 20.3212 20.3211 19.4248 20.3211 18.4012L20.3211 5.6001C20.3211 4.57648 19.4247 3.68011 18.4012 3.68011L5.59999 3.68011C4.57643 3.68011 3.68005 4.57648 3.68005 5.6001L3.68005 18.4012C3.68005 19.4248 4.57643 20.3212 5.59999 20.3212L18.4012 20.3212ZM17.4401 11.3494L13.6002 11.3494L13.6002 11.3483C13.215 11.3494 12.9594 11.095 12.9594 10.7087L12.9594 6.86877C12.9594 6.48718 13.215 6.23163 13.599 6.22925C13.9842 6.23163 14.2398 6.48718 14.2398 6.86877L14.2398 9.17273L17.9512 5.46124C18.0686 5.3396 18.2304 5.27087 18.3994 5.27087C18.5685 5.27087 18.7303 5.3396 18.8476 5.46124C18.9708 5.57751 19.0406 5.73944 19.0406 5.90881C19.0406 6.07825 18.9708 6.24011 18.8476 6.35645L15.1362 10.0703L17.4401 10.0703C17.8265 10.0715 18.082 10.3259 18.0797 10.7099C18.082 11.0963 17.8265 11.3506 17.4401 11.3494ZM6.69115 18.358L10.4026 14.6454L10.4026 16.9493C10.4026 17.3345 10.6582 17.5901 11.0422 17.5901C11.4262 17.5901 11.6818 17.3345 11.683 16.9493L11.683 13.1094C11.683 12.7266 11.4262 12.4722 11.0422 12.4698L7.20233 12.4698C6.81834 12.4722 6.56276 12.7266 6.56276 13.1106C6.56276 13.4958 6.81834 13.7514 7.20354 13.7502L9.50746 13.7502L5.79478 17.4617C5.67188 17.5784 5.60228 17.7404 5.60228 17.9099C5.60228 18.0793 5.67188 18.2413 5.79478 18.358C5.91145 18.481 6.07349 18.5505 6.24297 18.5505C6.41243 18.5505 6.57446 18.481 6.69115 18.358Z" clip-rule="evenodd" fill-rule="evenodd"/>\n</svg>',
    /** 全屏 */ globalFullscreen: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="fullscreen">\n      <path d="M8 4L6 4C4.89 4 4 4.89 4 6L4 8" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n     	<path d="M4 16L4 18C4 19.1 4.89 20 6 20L8 20" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n     	<path d="M16 20L18 20C19.1 20 20 19.1 20 18L20 16" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n     	<path d="M20 8L20 6C20 4.89 19.1 4 18 4L16 4" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n    </svg>',
    /** 退出全屏 */ exitGlobalFullscreen: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="exitFullscreen">\n        <path d="M4 8L6 8C7.1 8 8 7.1 8 6L8 4"  stroke-width="1.488819" stroke-linejoin="round" stroke-linecap="round"/>\n     	<path d="M8 20L8 18C8 16.89 7.1 16 6 16L4 16"  stroke-width="1.488819" stroke-linejoin="round" stroke-linecap="round"/>\n     	<path d="M20 16L18 16C16.89 16 16 16.89 16 18L16 20"  stroke-width="1.488819" stroke-linejoin="round" stroke-linecap="round"/>\n     	<path d="M16 4L16 6C16 7.1 16.89 8 18 8L20 8"  stroke-width="1.488819" stroke-linejoin="round" stroke-linecap="round"/>\n    </svg>',
    /** 关闭 */ close: '<svg width="1em" height="1em" viewBox="0 0 24 24" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="close"><path d="M6.34 6.34L17.65 17.65" stroke-width="1.5" stroke-linecap="round"/><path d="M6.34 17.65L17.65 6.34" stroke-width="1.5" stroke-linecap="round"/></svg>',
    closeCircleOutLined: '<svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" focusable="false" aria-hidden="true" data-icon="close-circle">\n  <path d="M8 1C11.866 1 15 4.13401 15 8C15 11.866 11.866 15 8 15C4.13401 15 1 11.866 1 8C1 4.13401 4.13401 1 8 1ZM8 2C4.68629 2 2 4.68629 2 8C2 11.3137 4.68629 14 8 14C11.3137 14 14 11.3137 14 8C14 4.68629 11.3137 2 8 2ZM10.5844 5.40312C10.6531 5.40312 10.7094 5.45937 10.7094 5.52812C10.7094 5.55781 10.7 5.5875 10.6812 5.60938L8.64844 8.03125L10.6781 10.4516C10.6969 10.475 10.7078 10.5031 10.7078 10.5328C10.7078 10.6031 10.6516 10.6578 10.5828 10.6578L9.55156 10.6531L8 8.80312L6.44844 10.6547L5.41563 10.6594C5.34688 10.6594 5.29063 10.6031 5.29063 10.5344C5.29063 10.5047 5.30156 10.4766 5.32031 10.4531L7.35313 8.03281L5.32031 5.61094C5.30156 5.5875 5.29063 5.55937 5.29063 5.52969C5.29063 5.45937 5.34688 5.40469 5.41563 5.40469L6.44844 5.40937L8 7.25937L9.55313 5.40781L10.5844 5.40312Z" fill-rule="evenodd" />\n  </svg>',
    /** 云台 */ ptz: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="ptz">\n      <circle cx="12" cy="12" r="2.771739" stroke-width="1.5"/>\n      <path d="M9.06 5.14L10.76 3.8C11.48 3.23 12.51 3.23 13.23 3.8L14.93 5.14" stroke-width="1.5" stroke-linecap="round"/>\n      <path d="M4.87 14.93L3.54 13.23C2.97 12.51 2.97 11.48 3.54 10.76L4.87 9.06" stroke-width="1.5" stroke-linecap="round"/>\n      <path d="M18.91 14.93L20.24 13.23C20.81 12.51 20.81 11.48 20.24 10.76L18.91 9.06" stroke-width="1.5" stroke-linecap="round"/>\n      <path d="M9.06 18.69L10.76 20.02C11.48 20.59 12.51 20.59 13.23 20.02L14.93 18.69" stroke-width="1.5" stroke-linecap="round"/>\n    </svg>',
    /** 下载 */ download: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"  stroke="currentColor" focusable="false" aria-hidden="true" data-icon="download">\n      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="m20,14.83l0,3.67c0,0.55 -0.45,1 -1,1l-14,0c-0.56,0 -1,-0.45 -1,-1l0,-3.67"/>\n      <path fill="currentColor" d="m11.125,9.66357l-2.59094,0c-0.44544,0 -0.66846,0.53853 -0.35352,0.85353l3.45956,3.4595c0.1952,0.1953 0.5119,0.1953 0.7071,0l3.4596,-3.4595c0.3149,-0.315 0.0919,-0.85353 -0.3536,-0.85353l-2.5782,0l0,-5.95654c0,-0.48315 -0.3917,-0.875 -0.875,-0.875c-0.4833,0 -0.875,0.39185 -0.875,0.875l0,5.95654z"/>\n    </svg>',
    /** sdk 卡 */ sdk: '<svg width="1em" height="1em" viewBox="0 0 20 20" fill="currentColor" focusable="false" aria-hidden="true" data-icon="sdk">\n      <path d="M6.20253 2.50012L11.6496 2.50012C12.2335 2.50012 12.7939 2.72827 13.2069 3.13391L15.3547 5.24329C15.7677 5.64893 16 6.19934 16 6.77271L16 15.1062C16 16.3011 15.0142 17.2694 13.7975 17.2694L6.20253 17.2694C4.98578 17.2694 4 16.3011 4 15.1062L4 4.66333C4 3.46826 4.98578 2.50012 6.20253 2.50012ZM8.07051 6.09814C8.02467 5.76025 7.73502 5.49976 7.38452 5.49976C7.00217 5.49976 6.69221 5.80969 6.69221 6.19202L6.69221 8.49976L6.69853 8.59375C6.74437 8.93164 7.03403 9.19202 7.38452 9.19202C7.76688 9.19202 8.07683 8.88208 8.07683 8.49976L8.07683 6.19202L8.07051 6.09814ZM9.69238 5.49976C10.0429 5.49976 10.3325 5.76025 10.3784 6.09814L10.3847 6.19202L10.3847 8.49976C10.3847 8.88208 10.0747 9.19202 9.69238 9.19202C9.34189 9.19202 9.05223 8.93164 9.00639 8.59375L9.00008 8.49976L9.00008 6.19202C9.00008 5.80969 9.31003 5.49976 9.69238 5.49976ZM12.686 6.09814C12.6402 5.76025 12.3505 5.49976 12 5.49976C11.6176 5.49976 11.3077 5.80969 11.3077 6.19202L11.3077 8.49976L11.314 8.59375C11.3598 8.93164 11.6495 9.19202 12 9.19202C12.3824 9.19202 12.6923 8.88208 12.6923 8.49976L12.6923 6.19202L12.686 6.09814Z" clip-rule="evenodd" fill-rule="evenodd"/>\n    </svg>',
    /** 云存储 */ cloudRec: '<svg width="1em" height="1em" viewBox="0 0 20 20" fill="currentColor" focusable="false" aria-hidden="true" data-icon="cloud">\n      <path d="M9.76489 4.00439C7.65723 4.08447 5.79883 5.23486 4.89697 6.94995L4.78638 7.17236C2.60205 7.62524 1 9.40649 1 11.5239C1 14.0032 3.17749 16 5.84619 16L9.32983 16L9.32983 13.3784L7.66479 13.3784C7.21924 13.3784 6.99634 12.8398 7.31128 12.5249L9.63892 10.197C9.83423 10.002 10.1509 10.002 10.3462 10.197L12.6738 12.5249C12.9888 12.8398 12.7659 13.3784 12.3203 13.3784L10.6553 13.3784L10.6553 16L14.9846 16C17.1948 16 19 14.3445 19 12.2856L18.9954 12.1052C18.9058 10.3704 17.533 8.95557 15.7456 8.63818L15.6372 8.62036L15.6152 8.4624C15.2087 5.93188 12.8438 4 10 4L9.76489 4.00439Z" clip-rule="evenodd" fill-rule="evenodd"/>\n    </svg>',
    /** 云录制 */ cloudRecord: '<svg width="1em" height="1em" viewBox="0 0 20 20" fill="currentColor" focusable="false" aria-hidden="true" data-icon="cloud-record">\n      <path d="M9.76489 4.00439C7.65723 4.08447 5.79883 5.23486 4.89697 6.94995L4.78638 7.17236C2.60205 7.62524 1 9.40649 1 11.5239C1 14.0032 3.17749 16 5.84619 16L14.9846 16C17.1948 16 19 14.3445 19 12.2856L18.9954 12.1052C18.9058 10.3704 17.533 8.95557 15.7456 8.63818L15.6372 8.62036L15.6152 8.4624C15.2087 5.93188 12.8438 4 10 4L9.76489 4.00439ZM10.8674 13.9116L6.89038 13.9116C6.26294 13.9116 5.75391 13.3889 5.75391 12.7449L5.75391 9.24487C5.75391 8.60034 6.26294 8.07812 6.89038 8.07812L10.8674 8.07812C11.4954 8.07812 12.0039 8.60034 12.0039 9.24487L12.0039 10.2937C12.2932 10.0627 12.9229 9.63184 13.4836 9.271C13.8145 9.05811 14.2461 9.24219 14.2461 9.63599L14.2461 12.3655C14.2461 12.759 13.8142 12.9434 13.4836 12.7307C12.9321 12.3755 12.303 11.9438 12.0039 11.707L12.0039 12.7449C12.0039 13.3889 11.4954 13.9116 10.8674 13.9116Z" clip-rule="evenodd" fill-rule="evenodd"/>\n    </svg>',
    /** 回退 */ playBack: '<svg width="1em" height="1em" viewBox="0 0 26.8701 26.8701" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="play-back">\n      <path d="M8.48 4.24C8.48 4.24 7.39 8.16 7.77 7.77C11.29 4.26 16.99 4.26 20.5 7.77C24.02 11.29 24.02 16.99 20.5 20.5C16.99 24.02 11.29 24.02 7.77 20.5C6.03 18.76 5.16 16.49 5.14 14.21" stroke-width="1.5" stroke-linecap="round"/>\n    </svg>',
    /** 前进 */ playForward: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="play-forward">\n      <path d="M19.58 7.28C18.01 4.71 15.18 2.99 11.95 2.99C7 2.99 3 7 3 11.95C3 16.89 7 20.9 11.95 20.9C16.51 20.9 20.27 17.48 20.82 13.07" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n      <path d="M19.56 4.22L19.56 7.29" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n      <path d="M16.5 7.29L19.56 7.29" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n    </svg>',
    /** 过滤 */ filter: '<svg width="1em" height="1em" viewBox="0 0 20 20" fill="currentColor" focusable="false" aria-hidden="true" data-icon="filter">\n      <path d="M12.57 9.92L16.31 5.76C16.55 5.49 16.69 5.15 16.69 4.79C16.69 3.98 16.03 3.33 15.23 3.33L4.79 3.33C4.43 3.33 4.09 3.46 3.82 3.7L3.72 3.79C3.21 4.33 3.19 5.18 3.7 5.75L7.38 9.91L7.38 15.66C7.38 16.11 7.7 16.51 8.14 16.63L11.32 17.43C11.95 17.59 12.57 17.11 12.57 16.46L12.57 9.92ZM4.88 4.83L8.88 9.35L8.88 15.27L11.07 15.82L11.07 9.34L15.13 4.83L4.88 4.83Z" fill-rule="evenodd"/>\n    </svg>',
    /** 箭头 */ arrow: '<svg width="1em" height="1em" viewBox="0 0 30 30" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="arrow">\n        <path d="M23 19L15 12L7 19" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n    </svg>',
    /** 更多 */ more: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="more">\n      <path d="M4 6.8L20.8 6.8" stroke-width="1.5" stroke-linecap="round"/>\n      <path d="M4 12.39L12.4 12.39" stroke-width="1.5" stroke-linecap="round"/>\n      <path d="M4 18L8.19 18" stroke-width="1.5" stroke-linecap="round"/>\n    </svg>',
    moreDot: '<svg width="1em" height="1em" viewBox="0 0 20 20" fill="currentColor" focusable="false" aria-hidden="true" data-icon="more-dot">\n        <path d="M8.75 3.75C8.75 3.05964 9.30964 2.5 10 2.5C10.6904 2.5 11.25 3.05964 11.25 3.75C11.25 4.44036 10.6904 5 10 5C9.30964 5 8.75 4.44036 8.75 3.75ZM8.75 10C8.75 9.30964 9.30964 8.75 10 8.75C10.6904 8.75 11.25 9.30964 11.25 10C11.25 10.6904 10.6904 11.25 10 11.25C9.30964 11.25 8.75 10.6904 8.75 10ZM10 15C9.30964 15 8.75 15.5596 8.75 16.25C8.75 16.9404 9.30964 17.5 10 17.5C10.6904 17.5 11.25 16.9404 11.25 16.25C11.25 15.5596 10.6904 15 10 15Z" fill-rule="evenodd" />\n    </svg>',
    minusCircle: '<svg width="1em" height="1em" viewBox="0 0 20 20"  focusable="false" aria-hidden="true" data-icon="minus-circle">\n        		<path fill="currentColor" d="M10 3.75C13.4518 3.75 16.25 6.54822 16.25 10C16.25 13.4518 13.4518 16.25 10 16.25C6.54822 16.25 3.75 13.4518 3.75 10C3.75 6.54822 6.54822 3.75 10 3.75ZM10 5C7.23857 5 5 7.23858 5 10C5 12.7614 7.23857 15 10 15C12.7614 15 15 12.7614 15 10C15 7.23858 12.7614 5 10 5Z" fill-rule="evenodd" />\n		        <path stroke="currentColor" d="M7.46729 10.0588L12.4673 10.0588" stroke-linecap="round" stroke-width="1.25" />\n    </svg>',
    plusCircle: '<svg width="1em" height="1em" viewBox="0 0 20 20"  focusable="false" aria-hidden="true" data-icon="plus-circle">\n      <path fill="currentColor" d="M10 3.75C13.4518 3.75 16.25 6.54822 16.25 10C16.25 13.4518 13.4518 16.25 10 16.25C6.54822 16.25 3.75 13.4518 3.75 10C3.75 6.54822 6.54822 3.75 10 3.75ZM10 5C7.23857 5 5 7.23858 5 10C5 12.7614 7.23857 15 10 15C12.7614 15 15 12.7614 15 10C15 7.23858 12.7614 5 10 5Z" fill-rule="evenodd" />\n      <path stroke="currentColor" d="M7.46729 10.0588L12.4673 10.0588" stroke-linecap="round" stroke-width="1.25" />\n      <path stroke="currentColor" d="M0 0L5 0" stroke-linecap="round" stroke-width="1.25" transform="matrix(0,1,-1,0,9.96729,7.55884)" />\n    </svg>',
    /** 录制/摄像机 */ record: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="record">\n      <path d="M4.53 19C3.03 19 1.8 17.74 1.8 16.2L1.8 7.8C1.8 6.25 3.03 5 4.53 5L14.08 5C15.58 5 16.8 6.25 16.8 7.8L16.8 16.2C16.8 17.74 15.58 19 14.08 19L4.53 19Z" stroke-width="1.5" stroke-linejoin="round"/>\n      <path d="M17.25 13.64C17.94 14.2 18.97 15.03 20.36 16.15C21.09 16.74 22.19 16.21 22.19 15.27L22.19 8.72C22.19 7.78 21.09 7.25 20.36 7.84C18.99 8.94 17.96 9.77 17.28 10.32" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n    </svg>',
    recordCircle: '<svg width="1em" height="1em" viewBox="0 0 14 14" fill="currentColor" stroke="none" focusable="false" aria-hidden="true" data-icon="record-circle">\n		<path d="M7.00044 2.5C9.70278 2.5 11.8935 4.69068 11.8935 7.39302C11.8935 10.0954 9.70278 12.286 7.00044 12.286C4.2981 12.286 2.10742 10.0954 2.10742 7.39302C2.10742 4.69068 4.2981 2.5 7.00044 2.5ZM7.00044 3.5C4.85039 3.5 3.10742 5.24296 3.10742 7.39302C3.10742 9.54307 4.85039 11.286 7.00044 11.286C9.15049 11.286 10.8935 9.54307 10.8935 7.39302C10.8935 5.24296 9.15049 3.5 7.00044 3.5ZM9.50049 7.39252C9.50049 6.01181 8.3812 4.89252 7.00049 4.89252C5.61978 4.89252 4.50049 6.01181 4.50049 7.39252C4.50049 8.77323 5.61978 9.89252 7.00049 9.89252C8.3812 9.89252 9.50049 8.77323 9.50049 7.39252Z" fill-rule="evenodd" />\n  </svg>\n  ',
    /** 对讲 */ talk: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="talk">\n      	<path stroke="none" d="M12.22 18.95C12.65 18.95 13.01 19.21 13.07 19.54L13.08 19.64L13.08 21.78C13.08 22.16 12.69 22.47 12.22 22.47C11.78 22.47 11.42 22.21 11.37 21.87L11.36 21.78L11.36 19.64C11.36 19.26 11.74 18.95 12.22 18.95Z" fill-rule="evenodd"/>\n        <path d="M19.53 11.37L19.53 11.58C19.53 15.74 16.15 19.11 11.99 19.11C7.83 19.11 4.46 15.74 4.46 11.58L4.46 11.43" fill="none" stroke-width="1.5" stroke-linecap="round"/>\n        <path stroke="none" d="M12.05 1.52C9.3 1.52 7.07 3.58 7.07 6.12L7.07 12.07C7.07 14.61 9.3 16.67 12.05 16.67C14.79 16.67 17.02 14.61 17.02 12.07L17.02 6.12C17.02 3.58 14.79 1.52 12.05 1.52ZM8.57 12.07L8.57 6.12C8.57 5.94 8.59 5.75 8.63 5.57C8.67 5.36 8.74 5.16 8.83 4.96C8.86 4.89 8.9 4.82 8.93 4.75C9.09 4.46 9.3 4.21 9.55 3.97C9.64 3.89 9.73 3.81 9.83 3.74C10.08 3.55 10.35 3.4 10.66 3.28C10.79 3.23 10.93 3.19 11.06 3.15C11.38 3.07 11.71 3.02 12.05 3.02C12.38 3.02 12.71 3.07 13.03 3.15C13.17 3.19 13.3 3.23 13.43 3.28C13.74 3.4 14.02 3.55 14.27 3.74C14.36 3.81 14.45 3.89 14.54 3.97C14.79 4.21 15 4.46 15.16 4.75C15.2 4.82 15.23 4.89 15.26 4.96C15.35 5.16 15.42 5.36 15.46 5.57C15.5 5.75 15.52 5.94 15.52 6.12L15.52 12.07C15.52 12.26 15.5 12.44 15.46 12.63C15.42 12.83 15.35 13.04 15.26 13.24C15.23 13.31 15.2 13.38 15.16 13.45C15 13.73 14.79 13.99 14.54 14.22C14.45 14.3 14.36 14.38 14.27 14.45C14.02 14.64 13.74 14.79 13.43 14.91C13.3 14.96 13.17 15.01 13.03 15.05C12.71 15.13 12.38 15.17 12.05 15.17C11.71 15.17 11.38 15.13 11.06 15.05C10.93 15.01 10.79 14.96 10.66 14.91C10.35 14.79 10.08 14.64 9.83 14.45C9.73 14.38 9.64 14.3 9.55 14.22C9.3 13.99 9.09 13.73 8.93 13.45C8.9 13.38 8.86 13.31 8.83 13.24C8.74 13.04 8.67 12.83 8.63 12.63C8.59 12.44 8.57 12.26 8.57 12.07Z" fill-rule="evenodd"/>\n      </svg>',
    talkGrowth: function talkGrowth(prefix) {
        return '<svg width="1em" height="1em" viewBox="0 0 24 24" focusable="false" aria-hidden="true" data-icon="talk-growth">\n      		<g fill="currentColor" stroke="currentColor">\n            <path stroke="none" d="M9.22313 18.9543C9.6588 18.9543 10.0189 19.2133 10.0759 19.5494L10.0837 19.6428L10.0837 21.7847C10.0837 22.1649 9.69841 22.4732 9.22313 22.4732C8.78745 22.4732 8.42739 22.2142 8.37041 21.8781L8.36255 21.7847L8.36255 19.6428C8.36255 19.2626 8.74784 18.9543 9.22313 18.9543Z" fill-rule="evenodd" />\n            <path d="M16.5323 11.3779L16.5323 11.5872C16.5323 15.7472 13.1599 19.1197 8.99981 19.1197C4.83971 19.1197 1.46729 15.7472 1.46729 11.5872L1.46729 11.4335" fill-rule="evenodd" fill="none" stroke-width="1.5" />\n            <path stroke="none" d="M4.07861 6.12978C4.07861 3.589 6.30476 1.5293 9.05085 1.5293C11.7969 1.5293 14.0231 3.589 14.0231 6.12978L14.0231 12.075C14.0231 14.6158 11.7969 16.6755 9.05085 16.6755C6.30476 16.6755 4.07861 14.6158 4.07861 12.075L4.07861 6.12978ZM5.57861 12.075L5.57861 6.12978C5.57861 5.94083 5.597 5.75561 5.63376 5.57412C5.67605 5.36539 5.74265 5.16158 5.83357 4.9627C5.86625 4.8912 5.90164 4.82121 5.93974 4.75272C6.09781 4.4685 6.30245 4.21019 6.55365 3.97777C6.64206 3.89597 6.73424 3.81921 6.83019 3.7475C7.0816 3.55959 7.3589 3.40632 7.66207 3.28767C7.79552 3.23545 7.93107 3.19114 8.06871 3.15475C8.38503 3.07111 8.71241 3.0293 9.05085 3.0293C9.38929 3.0293 9.71668 3.07112 10.033 3.15475C10.1706 3.19114 10.3062 3.23545 10.4396 3.28767C10.7428 3.40632 11.0201 3.55959 11.2715 3.74749C11.3675 3.81921 11.4596 3.89596 11.548 3.97777C11.7993 4.2102 12.0039 4.46853 12.162 4.75276C12.2001 4.82124 12.2354 4.89122 12.2681 4.9627C12.359 5.16157 12.4256 5.36536 12.4679 5.57407C12.5047 5.75558 12.5231 5.94082 12.5231 6.12978L12.5231 12.075C12.5231 12.264 12.5047 12.4492 12.4679 12.6307C12.4256 12.8394 12.359 13.0432 12.2681 13.2421C12.2355 13.3136 12.2001 13.3835 12.162 13.452C12.0039 13.7362 11.7993 13.9946 11.548 14.227C11.4596 14.3088 11.3675 14.3856 11.2715 14.4573C11.0201 14.6452 10.7428 14.7985 10.4396 14.9171C10.3062 14.9693 10.1706 15.0136 10.033 15.05C9.71667 15.1337 9.38929 15.1755 9.05085 15.1755C8.71241 15.1755 8.38503 15.1337 8.06871 15.05C7.93107 15.0136 7.79552 14.9693 7.66207 14.9171C7.3589 14.7985 7.0816 14.6452 6.83019 14.4573C6.73424 14.3856 6.64206 14.3088 6.55365 14.227C6.30244 13.9946 6.09779 13.7363 5.93972 13.452C5.90163 13.3836 5.86625 13.3136 5.83357 13.2421C5.74265 13.0432 5.67605 12.8394 5.63377 12.6307C5.597 12.4492 5.57861 12.264 5.57861 12.075Z" fill-rule="evenodd" />\n          </g>\n          <g class="' + prefix + '-icon-talk-growth-dot">\n            <path class="' + prefix + '-icon-talk-growth-dot1" d="M19.1333 6.40039L22.8667 6.40039" stroke="currentColor" stroke-linecap="round" stroke-width="1.86666667" />\n            <path class="' + prefix + '-icon-talk-growth-dot2" d="M19.1333 10.1338L21.9331 10.1338" stroke="currentColor" stroke-linecap="round" stroke-width="1.86666667" />\n            <path class="' + prefix + '-icon-talk-growth-dot3" d="M19.1333 13.8672L20.9995 13.8672" stroke="currentColor" stroke-linecap="round" stroke-width="1.86666667" />\n            <path class="' + prefix + '-icon-talk-growth-dot4" d="M19.1333 17.6001L20.0669 17.6001" stroke="currentColor" stroke-linecap="round" stroke-width="1.86666667" />\n          </g>\n      </svg>';
    },
    /** 语音广播 */ broadcast: '\n  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" stroke="none" focusable="false" aria-hidden="true" data-icon="broadcast">\n <g>\n  <path id="矢量 1" d="m8.52109,6.76609l6.17823,-2.91335c0.2485,-0.11718 0.5027,-0.19531 0.7627,-0.2351c0.2034,-0.03077 0.4104,-0.03809 0.6211,-0.02173c0.2092,0.01636 0.4116,0.05493 0.6069,0.11621c0.2278,0.07129 0.4461,0.1731 0.6548,0.30542c0.2087,0.13232 0.394,0.28638 0.5557,0.46216l0.0002,0l0,0c0.1384,0.15064 0.2598,0.31714 0.3638,0.49951c0.1047,0.18335 0.1865,0.37354 0.2451,0.57081c0.0752,0.25219 0.1128,0.51562 0.1128,0.79004l0,10.64651c0,0.2744 -0.0376,0.5379 -0.1128,0.7901l0,0c-0.0586,0.197 -0.1404,0.3874 -0.2451,0.5708c-0.104,0.1823 -0.2254,0.3488 -0.364,0.4995c-0.1617,0.1758 -0.347,0.3298 -0.5557,0.4621c-0.2087,0.1324 -0.427,0.2342 -0.6548,0.3054c-0.1953,0.0611 -0.3977,0.0999 -0.6069,0.1163c-0.2107,0.0163 -0.4175,0.009 -0.6209,-0.0218c-0.2602,-0.0398 -0.5144,-0.1181 -0.7629,-0.2351l-5.45044,-2.5703l0,2.759c0,0.1036 -0.01831,0.1995 -0.05494,0.2879c-0.03662,0.0886 -0.09155,0.1692 -0.16479,0.2424c-0.14624,0.1465 -0.32324,0.2197 -0.53027,0.2197l-2,0c-0.14209,0 -0.27344,-0.0373 -0.39429,-0.112c-0.12085,-0.0745 -0.21289,-0.1756 -0.27661,-0.3025l-1.99268,-3.9856c-0.06225,-0.0234 -0.12402,-0.0481 -0.18555,-0.074c-0.26953,-0.114 -0.52417,-0.2502 -0.7644,-0.4084c-0.26636,-0.1758 -0.51489,-0.3789 -0.74512,-0.6094c-0.23047,-0.2302 -0.43359,-0.4788 -0.60937,-0.7451c-0.1582,-0.2403 -0.29444,-0.4949 -0.40845,-0.7644c-0.11328,-0.2679 -0.20068,-0.5413 -0.26245,-0.8206l0,0c-0.07398,-0.3347 -0.11108,-0.6775 -0.11108,-1.0286c0,-0.351 0.0371,-0.6938 0.11108,-1.0285c0.06177,-0.2793 0.14917,-0.5528 0.26245,-0.8206c0.11401,-0.26953 0.25025,-0.52417 0.40845,-0.7644c0.17578,-0.26636 0.3789,-0.5149 0.60937,-0.74512c0.23023,-0.23047 0.47876,-0.4336 0.74512,-0.60938l0,0c0.24023,-0.1582 0.49487,-0.29444 0.7644,-0.40845c0.26783,-0.11328 0.54126,-0.20068 0.82056,-0.26245l0,0l0,0l0,0c0.33472,-0.07398 0.67749,-0.11109 1.02857,-0.11109l2.93872,0c0.02636,-0.0166 0.05444,-0.03198 0.08349,-0.04589zm0.72876,8.47948l6.08937,2.8716c0.1287,0.0606 0.2598,0.0987 0.3935,0.114c0.0772,0.0088 0.1551,0.0103 0.2337,0.0042c0.0857,-0.0068 0.1687,-0.0217 0.2495,-0.0452c0.1133,-0.0329 0.2219,-0.0822 0.3257,-0.1479c0.104,-0.0659 0.1948,-0.1431 0.2729,-0.2317c0.0554,-0.063 0.1045,-0.1318 0.147,-0.2063c0.0393,-0.0686 0.0713,-0.1397 0.0962,-0.2131c0.043,-0.1277 0.0647,-0.2625 0.0647,-0.4046l0,-10.64651c0,-0.14209 -0.0217,-0.2771 -0.0647,-0.40454c-0.0249,-0.07349 -0.0569,-0.14454 -0.0962,-0.21314c-0.0425,-0.07471 -0.0916,-0.14331 -0.147,-0.2063c-0.0781,-0.08862 -0.1689,-0.16577 -0.2729,-0.23169c-0.1038,-0.06567 -0.2124,-0.11523 -0.3257,-0.14795c-0.0808,-0.02344 -0.1638,-0.03833 -0.2495,-0.04517c-0.0786,-0.0061 -0.1565,-0.00463 -0.2337,0.00415c-0.1337,0.01539 -0.2648,0.05347 -0.3935,0.11402l-6.09034,2.87208l0.00097,7.16405zm13.58447,-7.9121l-2,1c-0.3757,0.18775 -0.8184,0.04029 -1.0063,-0.33545c-0.0552,-0.11035 -0.0813,-0.22656 -0.0813,-0.34033c0,-0.27344 0.1516,-0.53321 0.4167,-0.66602l2,-1c0.3757,-0.18775 0.8186,-0.04004 1.0064,0.33545c0.0551,0.11035 0.0813,0.22656 0.0813,0.34033c0,0.27368 -0.1514,0.53345 -0.4168,0.66602zm-15.08544,8.9785l-2.08667,0l1.30029,2.6006l0.78638,0l0,-2.6006zm0,-7.99998l-2.25,0c-0.24976,0 -0.49317,0.02734 -0.73023,0.08179c-0.18188,0.04174 -0.36011,0.09961 -0.53467,0.17334c-0.17944,0.07593 -0.34961,0.1665 -0.51049,0.27124c-0.18702,0.12231 -0.36133,0.26416 -0.52271,0.42554c-0.16138,0.16137 -0.30322,0.33569 -0.42554,0.52267c-0.10473,0.1609 -0.19531,0.3311 -0.27124,0.5105c-0.07373,0.1746 -0.13159,0.3528 -0.17334,0.5347c-0.05444,0.2371 -0.08178,0.4805 -0.08178,0.7302c0,0.2498 0.02734,0.4932 0.08178,0.7303c0.04175,0.1818 0.09961,0.3601 0.17334,0.5346c0.07593,0.1795 0.16651,0.3496 0.27124,0.5105c0.12232,0.187 0.26416,0.3614 0.42554,0.5227c0.16138,0.1614 0.33569,0.3033 0.52271,0.4256c0.16088,0.1047 0.33105,0.1953 0.51049,0.2712c0.17456,0.0737 0.35279,0.1316 0.53467,0.1734c0.23706,0.0544 0.48047,0.0817 0.73023,0.0817l2.25097,0l-0.00097,-6.49998zm12.75004,2.60058l2,0c0.4199,0 0.75,0.3301 0.75,0.75c0,0.4199 -0.3301,0.75 -0.75,0.75l-2,0c-0.42,0 -0.75,-0.3301 -0.75,-0.75c0,-0.4199 0.33,-0.75 0.75,-0.75zm0.3354,4.0791l2,1c0.2654,0.1326 0.4168,0.3924 0.4168,0.6661c0,0.1137 -0.0262,0.2299 -0.0813,0.3403c-0.1878,0.3755 -0.6307,0.5232 -1.0064,0.3354l-2,-1c-0.2651,-0.1328 -0.4167,-0.3925 -0.4167,-0.666c0,-0.1138 0.0261,-0.23 0.0813,-0.3403c0.1879,-0.3758 0.6306,-0.5232 1.0063,-0.3355z" fill-rule="evenodd"/>\n </g>\n</svg>',
    /** AI对话 */ aiChat: function aiChat(line_id) {
        return '<svg width="1em" height="1em" viewBox="2 2 18 18" fill="none">\n    <defs>\n        <linearGradient id="' + line_id + '" x1="8.31767559" x2="8.31767559" y1="0" y2="18.0010872" gradientUnits="userSpaceOnUse">\n          <stop stop-color="rgb(51,217,255)" offset="0.354430377" stop-opacity="1" />\n          <stop stop-color="rgb(206,119,255)" offset="1" stop-opacity="1" />\n        </linearGradient>\n    </defs>\n    <path d="M6.91721 0C8.77619 0 10.52 0.737553 11.8084 2.026C12.4502 2.6678 12.9613 3.42996 13.3093 4.26934C13.4416 4.58819 13.2903 4.95385 12.9714 5.08607C12.6526 5.21828 12.2869 5.06698 12.1547 4.74813C11.8697 4.06081 11.4508 3.43616 10.9245 2.90989C9.86818 1.85353 8.44127 1.25 6.91721 1.25C3.7873 1.25 1.25 3.7873 1.25 6.91721C1.25 10.0471 3.7873 12.5844 6.91721 12.5844C8.44127 12.5844 9.86818 11.9809 10.9245 10.9245C11.1686 10.6805 11.5643 10.6805 11.8084 10.9245C12.0525 11.1686 12.0525 11.5643 11.8084 11.8084C10.6655 12.9513 9.16441 13.6607 7.5424 13.8064L7.54221 17.3761C7.54221 17.7213 7.26239 18.0011 6.91721 18.0011C6.57203 18.0011 6.29221 17.7213 6.29221 17.3761L6.29175 13.8065C2.76456 13.4904 0 10.5267 0 6.91721C0 3.09694 3.09694 0 6.91721 0ZM11.0506 6.49482C11.2947 6.7389 11.2947 7.13463 11.0506 7.37871L7.54746 10.8819C7.30339 11.126 6.90766 11.126 6.66358 10.8819C6.4195 10.6378 6.4195 10.2421 6.66358 9.998L10.1668 6.49482C10.4108 6.25075 10.8066 6.25075 11.0506 6.49482ZM8.56622 4.55861L6.50122 9.49996C6.36812 9.81845 6.00204 9.96873 5.68355 9.83564C5.36507 9.70254 5.21478 9.33646 5.34788 9.01798L5.71248 8.14735L4.09417 6.52917L3.19846 6.88426C2.90422 7.00062 2.57458 6.87812 2.42392 6.60965C2.29698 6.28866 2.41781 5.84878 2.7388 5.72184L7.75973 3.73641C8.27389 3.53309 8.77942 4.04845 8.56622 4.55861ZM16.614 6.1714C16.6424 6.23564 16.6424 6.30883 16.614 6.37307L15.9639 7.84813C15.9356 7.91237 15.9356 7.98556 15.9639 8.0498L16.614 9.52486C16.6697 9.6512 16.6125 9.79877 16.4861 9.85446C16.4219 9.88277 16.3487 9.88277 16.2845 9.85446L14.8094 9.20428C14.7452 9.17597 14.672 9.17597 14.6077 9.20428L13.1327 9.85446C13.0063 9.91015 12.8588 9.85287 12.8031 9.72653C12.7747 9.66229 12.7747 9.5891 12.8031 9.52486L13.4532 8.0498C13.4816 7.98556 13.4816 7.91237 13.4532 7.84813L12.8031 6.37307C12.7474 6.24673 12.8047 6.09916 12.931 6.04347C12.9952 6.01516 13.0684 6.01516 13.1327 6.04347L14.6077 6.69365C14.672 6.72196 14.7452 6.72196 14.8094 6.69365L16.2845 6.04347C16.4108 5.98778 16.5584 6.04506 16.614 6.1714ZM6.84128 5.44268L5.36083 6.02833L6.2325 6.9L6.84128 5.44268Z" fill="url(#' + line_id + ')" fill-rule="nonzero" transform="matrix(0.707107,-0.707107,0.707107,0.707107,0.0854492,9.86798)" />\n  </svg>\n  ';
    },
    /** 相机/截图 */ capturePicture: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="capture-picture">\n      	<path d="M6.94 7.51C7.34 7.51 7.7 7.28 7.86 6.91L8.43 5.6C8.59 5.23 8.95 5 9.35 5L14.69 5C15.04 5 15.37 5.18 15.55 5.49L16.45 7.02C16.63 7.33 16.96 7.51 17.31 7.51L18.5 7.51C19.6 7.51 20.5 8.41 20.5 9.51L20.5 17C20.5 18.1 19.6 19 18.5 19L5.5 19C4.39 19 3.5 18.1 3.5 17L3.5 9.51C3.5 8.41 4.39 7.51 5.5 7.51L6.94 7.51Z" stroke-width="1.5"/>\n	      <circle cx="12" cy="12.525146" r="3.068097" stroke-width="1.5"/>\n    </svg>',
    /** 电子放大 */ zoom: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="zoom">\n      <ellipse cx="10.914795" cy="11.25" rx="8.004043" ry="8.25" stroke-width="1.5"/>\n      <path d="M14.31 11.04L8.05 11.14" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n      <path d="M11.13 14.22L11.23 7.95" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n      <path d="M16.45 17.83L19.36 20.83" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n    </svg>',
    /** 隐私遮蔽 */ privacyMasking: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="privacy-masking">\n      <path d="M12 19C11.15 19 10.31 18.82 9.49 18.5" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n      <path d="M20.88 12.46C18.98 15.96 15.49 19 11.99 19" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n      <path d="M19.07 8.92C19.76 9.72 20.38 10.61 20.88 11.53C21.03 11.82 21.03 12.17 20.88 12.46" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n      <path d="M5 19L19 5" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n      <path d="M9.77 14.22C8.54 12.99 8.54 11 9.77 9.77C11 8.54 12.99 8.54 14.22 9.77" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n      <path d="M17.04 6.95C15.49 5.75 13.74 5 12 5C8.5 5 5.01 8.03 3.11 11.53C2.96 11.82 2.96 12.17 3.11 12.46C4.06 14.21 5.41 15.84 6.95 17.04" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>\n    </svg>',
    info: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" focusable="false" aria-hidden="true" data-icon="info">\n      <path d="M12 1.5C6.20154 1.5 1.5 6.20156 1.5 12C1.5 17.7984 6.20154 22.5 12 22.5C17.7985 22.5 22.5 17.7984 22.5 12C22.5 6.20156 17.7985 1.5 12 1.5ZM10.875 7.875C10.875 8.49609 11.3789 9 12 9C12.6211 9 13.125 8.49609 13.125 7.875C13.125 7.25391 12.6211 6.75 12 6.75C11.3789 6.75 10.875 7.25391 10.875 7.875ZM12.75 17.0625C12.75 17.1656 12.6656 17.25 12.5625 17.25L11.4375 17.25C11.3344 17.25 11.25 17.1656 11.25 17.0625L11.25 10.6875C11.25 10.5844 11.3344 10.5 11.4375 10.5L12.5625 10.5C12.6656 10.5 12.75 10.5844 12.75 10.6875L12.75 17.0625Z" clip-rule="evenodd" fill-rule="evenodd"/>\n    </svg>',
    error: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" focusable="false" aria-hidden="true" data-icon="error">\n        <path d="M1.5 12C1.5 6.20156 6.20157 1.5 12 1.5C17.7984 1.5 22.5 6.20156 22.5 12C22.5 17.7984 17.7984 22.5 12 22.5C6.20157 22.5 1.5 17.7984 1.5 12ZM14.3297 15.982L15.8766 15.9891C15.9797 15.9891 16.0641 15.9047 16.0641 15.8016C16.0641 15.757 16.0477 15.7148 16.0195 15.6797L12.9727 12.0469L16.0172 8.4164C16.0453 8.38125 16.0617 8.33906 16.0617 8.29453C16.0617 8.18906 15.9774 8.10703 15.8742 8.10703L14.3273 8.11406L12 10.8891L9.67267 8.11172L8.12344 8.10469C8.02032 8.10469 7.93594 8.18906 7.93594 8.29219C7.93594 8.33672 7.95233 8.37891 7.98047 8.41406L11.0297 12.0445L7.98047 15.6773C7.95233 15.7125 7.93594 15.7547 7.93594 15.7992C7.93594 15.9047 8.02032 15.9867 8.12344 15.9867L9.67267 15.9797L12 13.2047L14.3297 15.982Z" clip-rule="evenodd"  fill-rule="evenodd"/>\n      </svg>',
    infoCircleOutLined: '<svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" focusable="false" aria-hidden="true" data-icon="info-circle">\n  <path d="M8 1C11.866 1 15 4.13401 15 8C15 11.866 11.866 15 8 15C4.13401 15 1 11.866 1 8C1 4.13401 4.13401 1 8 1ZM8 2C4.68629 2 2 4.68629 2 8C2 11.3137 4.68629 14 8 14C11.3137 14 14 11.3137 14 8C14 4.68629 11.3137 2 8 2ZM7.25 5.25C7.25 5.66421 7.58579 6 8 6C8.41421 6 8.75 5.66421 8.75 5.25C8.75 4.83579 8.41421 4.5 8 4.5C7.58579 4.5 7.25 4.83579 7.25 5.25ZM8.5 7.125C8.5 7.05625 8.44375 7 8.375 7L7.625 7C7.55625 7 7.5 7.05625 7.5 7.125L7.5 11.375C7.5 11.4438 7.55625 11.5 7.625 11.5L8.375 11.5C8.44375 11.5 8.5 11.4438 8.5 11.375L8.5 7.125Z" fill-rule="evenodd"/>\n      </svg>',
    warnCircleOutLined: '<svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" focusable="false" aria-hidden="true" data-icon="info-circle">\n  <path d="M8 1C11.866 1 15 4.13401 15 8C15 11.866 11.866 15 8 15C4.13401 15 1 11.866 1 8C1 4.13401 4.13401 1 8 1ZM8 2C4.68629 2 2 4.68629 2 8C2 11.3137 4.68629 14 8 14C11.3137 14 14 11.3137 14 8C14 4.68629 11.3137 2 8 2ZM7.5 8.875C7.5 8.94375 7.55625 9 7.625 9L8.375 9C8.44375 9 8.5 8.94375 8.5 8.875L8.5 4.625C8.5 4.55625 8.44375 4.5 8.375 4.5L7.625 4.5C7.55625 4.5 7.5 4.55625 7.5 4.625L7.5 8.875ZM7.25 10.75C7.25 11.1642 7.58579 11.5 8 11.5C8.41421 11.5 8.75 11.1642 8.75 10.75C8.75 10.3358 8.41421 10 8 10C7.58579 10 7.25 10.3358 7.25 10.75Z" fill-rule="evenodd" />\n          </svg>',
    date: '<svg width="1em" height="1em" viewBox="0 0 20 20" fill="currentColor" focusable="false" aria-hidden="true" data-icon="date">\n    <g>\n    <path d="m13.35,5.9c-0.3,0 -0.5,-0.2 -0.5,-0.5l0,-3.3c0,-0.3 0.2,-0.5 0.5,-0.5s0.5,0.2 0.5,0.5l0,3.3c0,0.3 -0.3,0.5 -0.5,0.5z" />\n    <path d="m6.65,5.9c-0.3,0 -0.5,-0.2 -0.5,-0.5l0,-3.3c0,-0.3 0.2,-0.5 0.5,-0.5s0.5,0.2 0.5,0.5l0,3.3c0,0.3 -0.2,0.5 -0.5,0.5z" />\n    <path d="m17.45,8.4l-15,0c-0.3,0 -0.5,-0.2 -0.5,-0.5s0.2,-0.5 0.5,-0.5l15,0c0.3,0 0.5,0.2 0.5,0.5s-0.2,0.5 -0.5,0.5z" />\n    <path d="m15.85,18.4l-11.7,0c-1.2,0 -2.2,-1 -2.2,-2.2l0,-10.8c0,-1.2 1,-2.2 2.2,-2.2l11.7,0c1.2,0 2.2,1 2.2,2.2l0,10.8c-0.1,1.3 -1,2.2 -2.2,2.2zm-11.7,-14.1c-0.6,0 -1.2,0.5 -1.2,1.2l0,10.8c0,0.6 0.5,1.2 1.2,1.2l11.7,0c0.6,0 1.2,-0.5 1.2,-1.2l0,-10.9c0,-0.6 -0.5,-1.2 -1.2,-1.2l-11.7,0l0,0.1z" />\n    <path d="m9.95,12c-0.4,0 -0.7,-0.3 -0.7,-0.7c0,-0.2 0.1,-0.4 0.2,-0.5s0.3,-0.2 0.5,-0.2l0,0l0,0c0.4,0 0.7,0.3 0.7,0.7s-0.3,0.7 -0.7,0.7z" />\n    <path d="m14.15,12c-0.4,0 -0.7,-0.3 -0.7,-0.7c0,-0.2 0.1,-0.4 0.2,-0.5c0.1,-0.1 0.3,-0.2 0.5,-0.2c0.4,0 0.7,0.3 0.7,0.7s-0.3,0.7 -0.7,0.7zm0,-1c-0.2,0 -0.3,0.1 -0.3,0.3c0,0.2 0.3,0.4 0.5,0.2c0.1,-0.1 0.1,-0.1 0.1,-0.2c0,-0.2 -0.1,-0.3 -0.3,-0.3z" />\n    <path d="m5.85,15.3c-0.4,0 -0.7,-0.3 -0.7,-0.7c0,-0.2 0.1,-0.4 0.2,-0.5c0.1,-0.1 0.3,-0.2 0.5,-0.2l0,0l0,0c0.4,0 0.7,0.3 0.7,0.7c0,0.4 -0.3,0.7 -0.7,0.7z" />\n    <path d="m9.95,15.3c-0.4,0 -0.7,-0.3 -0.7,-0.7c0,-0.2 0.1,-0.4 0.2,-0.5c0.1,-0.1 0.3,-0.2 0.5,-0.2l0,0l0,0c0.4,0 0.7,0.3 0.7,0.7c0.1,0.4 -0.3,0.7 -0.7,0.7z" />\n    </g>\n  </svg>',
    add: '<svg fill="currentColor" width="1em" height="1em" viewBox="0 0 20 20" focusable="false" aria-hidden="true" data-icon="add">\n  <path d="M10.5859 2.96875L9.41406 2.96875C9.3099 2.96875 9.25781 3.02083 9.25781 3.125L9.25781 9.25781L3.4375 9.25781C3.38542 9.25781 3.34635 9.27083 3.32031 9.29688C3.29427 9.32292 3.28125 9.36198 3.28125 9.41406L3.28125 10.5859C3.28125 10.6901 3.33333 10.7422 3.4375 10.7422L9.25781 10.7422L9.25781 16.875C9.25781 16.9792 9.3099 17.0312 9.41406 17.0312L10.5859 17.0312C10.6901 17.0312 10.7422 16.9792 10.7422 16.875L10.7422 10.7422L16.5625 10.7422C16.6667 10.7422 16.7188 10.6901 16.7188 10.5859L16.7188 9.41406C16.7188 9.3099 16.6667 9.25781 16.5625 9.25781L10.7422 9.25781L10.7422 3.125C10.7422 3.07292 10.7292 3.03385 10.7031 3.00781C10.6771 2.98177 10.638 2.96875 10.5859 2.96875Z" fill-rule="evenodd" /></svg>',
    reduce: '<svg fill="currentColor" width="1em" height="1em" viewBox="0 0 20 20" focusable="false" aria-hidden="true" data-icon="reduce">\n   	<path  d="M3.4375 9.25781L16.5625 9.25781C16.6667 9.25781 16.7188 9.3099 16.7188 9.41406L16.7188 10.5859C16.7188 10.6901 16.6667 10.7422 16.5625 10.7422L3.4375 10.7422C3.33333 10.7422 3.28125 10.6901 3.28125 10.5859L3.28125 9.41406C3.28125 9.3099 3.33333 9.25781 3.4375 9.25781Z" fill-rule="evenodd" />\n  </svg>',
    /** 直播 */ live: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="live">\n    <rect width="18" height="13" x="3" y="7" rx="1.6" stroke-linejoin="round" stroke-width="1.5"/>\n    <path d="M8.26636 4.8L10.466 7" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/>\n    <path d="M15.996 4.8L13.796 7" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/>\n    <path d="M9.8 17L15.4 13.354L9.8 10L9.8 17Z" fill="currentColor" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/>\n  </svg>',
    /** 回放 */ recDropdown: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="rec-dropdown">\n    <path d="M9.168 2.556C9.168 2.556 12.51 4.445 12 4.445C7.306 4.445 3.5 8.251 3.5 12.945C3.5 17.64 7.306 21.445 12 21.445C16.695 21.445 20.5 17.64 20.5 12.945C20.5 10.622 19.568 8.517 18.058 6.982" stroke-linecap="round" stroke-width="1.5"/>\n    <path d="M11.61 9.829L11.61 13.731L16.064 13.731" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/>\n  </svg>',
    /** 消息/告警 */ alarmMessage: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false" aria-hidden="true" data-icon="alarm-message">\n    <path d="M9.708 18.344L9.708 18.709C9.708 19.974 10.734 21 12 21C13.266 21 14.292 19.974 14.292 18.709L14.292 18.343" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/>\n    <path d="M13.833 5.751L13.833 4.833C13.833 3.821 13.013 3 12 3C10.987 3 10.167 3.821 10.167 4.833L10.167 5.751" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/>\n    <path d="M6.563 10.189C6.563 7.686 8.592 5.657 11.094 5.657L12.907 5.657C15.41 5.657 17.438 7.686 17.438 10.189L17.438 12.986C17.438 13.516 17.649 14.025 18.024 14.4L18.665 15.04C19.04 15.416 19.251 15.925 19.251 16.455C19.251 17.499 18.405 18.345 17.361 18.345L6.64 18.345C5.596 18.345 4.75 17.499 4.75 16.455C4.75 15.925 4.961 15.416 5.336 15.04L5.977 14.4C6.352 14.025 6.563 13.516 6.563 12.986L6.563 10.189Z" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/>\n  </svg>',
    time: '<svg fill="currentColor" width="1em" height="1em" viewBox="0 0 20 20" focusable="false" aria-hidden="true" data-icon="time">\n   	<path d="M10 1.66504C14.6026 1.66521 18.333 5.39635 18.333 9.99902C18.3328 14.6015 14.6025 18.3319 10 18.332C5.39733 18.332 1.66619 14.6017 1.66602 9.99902C1.66602 5.39624 5.39722 1.66504 10 1.66504ZM10 2.91504C6.08758 2.91504 2.91602 6.0866 2.91602 9.99902C2.91619 13.9113 6.08769 17.082 10 17.082C13.9122 17.0819 17.0828 13.9112 17.083 9.99902C17.083 6.08671 13.9123 2.91521 10 2.91504ZM10 6.875C10.3451 6.87508 10.625 7.1549 10.625 7.5V9.59863L10.71 9.63672C12.71 10.5481 13.253 10.796 13.6406 10.9727L13.7217 11.0098L13.8008 11.0459C13.8799 11.082 13.9609 11.1179 14.0557 11.1611C14.3697 11.3043 14.5083 11.6752 14.3652 11.9893C14.2221 12.3034 13.8512 12.442 13.5371 12.2988C13.4108 12.2412 13.3093 12.1949 13.2031 12.1465L13.1221 12.1094C12.7068 11.9201 12.1127 11.6495 9.74023 10.5684C9.51771 10.4667 9.375 10.2447 9.375 10V7.5C9.37504 7.15485 9.65485 6.875 10 6.875Z"/>\n  </svg>',
    list: '<svg stroke="currentColor" fill="none" width="1em" height="1em" viewBox="0 0 24 24" focusable="false" aria-hidden="true" data-icon="list">\n   	<path d="M10.9995 5H21.0005" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>\n    <path d="M10.9995 12H21.0005" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>\n    <path d="M10.9995 19H21.0005" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>\n    <path fill-rule="evenodd" clip-rule="evenodd" d="M6.99951 5C6.99951 3.896 6.10351 3 4.99951 3C3.89551 3 2.99951 3.896 2.99951 5C2.99951 6.105 3.89551 7 4.99951 7C6.10351 7 6.99951 6.105 6.99951 5V5Z" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>\n    <path fill-rule="evenodd" clip-rule="evenodd" d="M6.99951 12C6.99951 10.896 6.10351 10 4.99951 10C3.89551 10 2.99951 10.896 2.99951 12C2.99951 13.105 3.89551 14 4.99951 14C6.10351 14 6.99951 13.105 6.99951 12V12Z" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>\n    <path fill-rule="evenodd" clip-rule="evenodd" d="M6.99951 12C6.99951 10.896 6.10351 10 4.99951 10C3.89551 10 2.99951 10.896 2.99951 12C2.99951 13.105 3.89551 14 4.99951 14C6.10351 14 6.99951 13.105 6.99951 12V12Z" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>\n    <path fill-rule="evenodd" clip-rule="evenodd" d="M6.99951 19C6.99951 17.896 6.10351 17 4.99951 17C3.89551 17 2.99951 17.896 2.99951 19C2.99951 20.105 3.89551 21 4.99951 21C6.10351 21 6.99951 20.105 6.99951 19V19Z" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>\n  </svg>'
};

/**
 * 创建 icon 组件
 * @param svg - svg 字符串
 * @param type - icon 类型
 * @returns icon 组件
 * @example
 * ```ts
 * createIcon('<svg>....</svg>', 'logo') // <span class="ezplayer-icon ezplayer-icon-logo"><svg>....</svg></span>
 * ```
 */ function createIcon(svg, type, attr) {
    if (attr === void 0) attr = {};
    var attrStr = '';
    if (attr) {
        Object.keys(attr).forEach(function(key) {
            // 属性值必须转义：所有控件的 title 都来自 options.locales，
            // 不转义时 `x" onmouseover="alert(1)` 这样的文案可以闭合属性并挂上事件
            if (!(attr[key] === undefined || attr[key] === null)) attrStr += key + '="' + utilsTools.escapeHtml(attr[key]) + '"';
        });
    }
    return '<span class="' + PREFIX_CLASS + "-icon " + PREFIX_CLASS + "-icon-" + type + '" ' + attrStr + ">" + svg + "</span>";
}
var IconComponents = {
    /** 播放 */ play: function play(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.play, 'play', attr);
    },
    /** 暂停 */ pause: function pause(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.pause, 'pause', attr);
    },
    volume: function volume(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.volume(PREFIX_CLASS), 'volume', attr);
    },
    mobileFullscreen: function mobileFullscreen(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.mobileFullscreen, 'mobile-fullscreen', attr);
    },
    exitFullscreen: function exitFullscreen(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.exitFullscreen, 'exit-fullscreen', attr);
    },
    fullscreen: function fullscreen(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.fullscreen, 'fullscreen', attr);
    },
    exitGlobalFullscreen: function exitGlobalFullscreen(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.exitGlobalFullscreen, 'exit-global-fullscreen', attr);
    },
    globalFullscreen: function globalFullscreen(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.globalFullscreen, 'global-fullscreen', attr);
    },
    capturePicture: function capturePicture(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.capturePicture, 'capture-picture', attr);
    },
    ptz: function ptz(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.ptz, 'ptz', attr);
    },
    record: function record(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.record, 'record', attr);
    },
    recordCircle: function recordCircle(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.recordCircle, 'record-circle', attr);
    },
    talk: function talk(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.talk, 'talk', attr);
    },
    broadcast: function broadcast(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.broadcast, 'broadcast', attr);
    },
    aiChat: function aiChat(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.aiChat(attr.line_id), 'aiChat', attr);
    },
    talkGrowth: function talkGrowth(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.talkGrowth(PREFIX_CLASS), 'talk-growth', attr);
    },
    zoom: function zoom(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.zoom, 'zoom', attr);
    },
    more: function more(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.more, 'more', attr);
    },
    moreDot: function moreDot(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.moreDot, 'more-dot', attr);
    },
    minusCircle: function minusCircle(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.minusCircle, 'minus-circle', attr);
    },
    plusCircle: function plusCircle(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.plusCircle, 'plus-circle', attr);
    },
    sdk: function sdk(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.sdk, 'sdk', attr);
    },
    cloudRec: function cloudRec(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.cloudRec, 'cloud-rec', attr);
    },
    cloudRecord: function cloudRecord(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.cloudRecord, 'cloud-record', attr);
    },
    error: function error(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.error, 'error', attr);
    },
    info: function info(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.info, 'info', attr);
    },
    close: function close(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.close, 'close', attr);
    },
    closeCircleOutLined: function closeCircleOutLined(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.closeCircleOutLined, 'close-circle', attr);
    },
    warnCircleOutLined: function warnCircleOutLined(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.warnCircleOutLined, 'warn-circle', attr);
    },
    infoCircleOutLined: function infoCircleOutLined(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.infoCircleOutLined, 'info-circle', attr);
    },
    date: function date(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.date, 'date', attr);
    },
    filter: function filter(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.filter, 'filter', attr);
    },
    add: function add(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.add, 'add', attr);
    },
    reduce: function reduce(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.reduce, 'reduce', attr);
    },
    /** 直播 */ live: function live(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.live, 'live', attr);
    },
    /** 回放 */ recDropdown: function recDropdown(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.recDropdown, 'rec-dropdown', attr);
    },
    /** 录像列表 */ recList: function recList(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.list, 'rec-list', attr);
    },
    /** 消息 */ alarmMessage: function alarmMessage(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.alarmMessage, 'alarm-message', attr);
    },
    time: function time(attr) {
        if (attr === void 0) attr = {};
        return createIcon(Icons.time, 'time', attr);
    }
};

function _extends$A() {
    _extends$A = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$A.apply(this, arguments);
}
function _inherits$x(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$x(subClass, superClass);
}
function _set_prototype_of$x(o, p) {
    _set_prototype_of$x = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$x(o, p);
}
var MESSAGE_DEFAULT_OPTIONS = {};
/**
 * 消息控件
 * @category Control
 */ var Message = /*#__PURE__*/ function(Control) {
    _inherits$x(Message, Control);
    function Message(options) {
        if (options === void 0) options = {};
        var _this;
        _this = Control.call(this, Object.assign({}, MESSAGE_DEFAULT_OPTIONS, _extends$A({}, options, {
            tagName: 'div',
            controlType: 'block'
        }))) || this, _this._$toast = null;
        _this.options = Object.assign({}, MESSAGE_DEFAULT_OPTIONS, options);
        _this.$container.classList.add("" + PREFIX_CLASS + "-message", "" + PREFIX_CLASS + "-hide"); // 默认隐藏   `${PREFIX_CLASS}-hide`
        return _this;
    }
    var _proto = Message.prototype;
    /**
   * info 普通消息， 内容默认字体白色
   * @param {string} msg 消息内容
   * @param {number} duration 认自动关闭延时，单位秒， 默认 2s后 关闭， 需手动 调用 hide()
   */ _proto.info = function info(msg, duration) {
        if (duration === void 0) duration = 2;
        this._toast(msg, 'info', duration);
    };
    /**
   * warn 警告消息， 内容默认字体黄色
   * @param {string} msg 消息内容
   * @param {number} duration 认自动关闭延时，单位秒， 默认 2s后 关闭， 需手动 调用 hide()
   */ _proto.warn = function warn(msg, duration) {
        if (duration === void 0) duration = 2;
        this._toast(msg, 'warn', duration);
    };
    /**
   * toast 错误消息（渲染在 rootContainer 上的浮层）
   * @param {string} msg 消息内容
   * @param {number} duration 自动关闭延时，单位秒， 默认 2s 后关闭
   */ _proto.toastError = function toastError(msg, duration) {
        if (duration === void 0) duration = 2;
        this._toast(msg, 'error', duration);
    };
    /**
   * error 错误消息， 内容默认字体红色
   * @param {string} msg 消息内容
   * @param {number=} duration 认自动关闭延时，单位秒， 默认 0 不关闭， 需手动 调用 hide()
   */ _proto.error = function error(msg, duration) {
        if (duration === void 0) duration = 0;
        this._show(this._getIcon('error') + '<div class="' + PREFIX_CLASS + '-message-msg">' + (msg || '') + "</div>", duration, 'error');
    };
    _proto._toast = function _toast(msg, type, duration) {
        var _this = this;
        if (type === void 0) type = 'info';
        if (duration === void 0) duration = 2;
        // 控件销毁后不再渲染 toast，避免在 rootContainer 上残留节点与定时器
        if (!this.$container) return;
        if (this._toastTimer) clearTimeout(this._toastTimer);
        this._toastTimer = null;
        if (this.options.rootContainer) {
            if (!this._$toast) {
                this._$toast = document.createElement('div');
                this._$toast.classList.add("" + PREFIX_CLASS + "-toast");
            }
            // msg 按 HTML 写入（不转义），允许消息文案携带链接、加粗等标记；来源由调用方保证可信
            this._$toast.innerHTML = '<div class="' + PREFIX_CLASS + '-toast-content">' + this._getIcon(type) + '<span class="' + PREFIX_CLASS + "-toast-msg " + PREFIX_CLASS + "-toast-" + type + '">' + msg + "</span></div>";
            this.options.rootContainer.appendChild(this._$toast);
            if (duration > 0) {
                this._toastTimer = setTimeout(function() {
                    var _this__$toast;
                    (_this__$toast = _this._$toast) == null ? void 0 : _this__$toast.remove();
                    _this._$toast = null;
                    if (_this._toastTimer) clearTimeout(_this._toastTimer);
                    _this._toastTimer = null;
                }, duration * 1000);
            }
        }
    };
    /**
   * 展示消息，如果同时调用多次只展示最后一次的消息
   * @param  {string} msg 消息内容， 支持 html dom 字符串
   * @param  {number} duration 认自动关闭延时，单位秒， 默认 0 不关闭 需手动 调用 hide()
   * @param  {MessageType} type 消息类型
   */ _proto._show = function _show(msg, duration, type) {
        var _this = this;
        if (duration === void 0) duration = 0;
        if (type === void 0) type = 'info';
        // 控件销毁后 Control.destroy() 会清空 $container；此时再调用（如播放器销毁后异步回调）
        // 必须直接忽略，否则写 null.innerHTML 会抛 TypeError
        if (!this.$container) return;
        if (this._timer) {
            // 清除上一次的定时器
            clearTimeout(this._timer);
            this._timer = null;
        }
        this.$popupContainer.classList.add("" + PREFIX_CLASS + "-has-message", PREFIX_CLASS + "-has-message-" + type);
        if (typeof this.options.render === 'function') {
            //
            this.$container.innerHTML = this.options.render(msg, duration, type);
        } else {
            this.$container.innerHTML = '<div class="' + PREFIX_CLASS + "-message-content " + PREFIX_CLASS + "-message-" + type + '">' + msg + "</div>";
        }
        //
        this.$container.style.display = 'flex';
        this.$container.classList.remove("" + PREFIX_CLASS + "-hide");
        if (duration > 0) {
            this._timer = setTimeout(function() {
                _this.hide();
                if (_this._timer) clearTimeout(_this._timer);
                _this._timer = null;
            }, duration * 1000);
        }
    };
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        var _this__$toast;
        if (this._timer) {
            // 清除上一次的定时器
            clearTimeout(this._timer);
            this._timer = null;
        }
        if (this._toastTimer) clearTimeout(this._toastTimer);
        this._toastTimer = null;
        (_this__$toast = this._$toast) == null ? void 0 : _this__$toast.remove();
        this._$toast = null;
        this.hide();
        Control.prototype.destroy.call(this);
    };
    /**
   * 隐藏消息， 并清空消息内容
   */ _proto.hide = function hide() {
        var _this = this;
        var _this_$popupContainer;
        // 控件销毁后 Control.destroy() 会清空 $container；此时再调用 hide()（例如播放器销毁后
        // 异步回调隐藏消息）必须直接忽略，否则写 null.innerHTML 会抛 TypeError (BUGOL-31429)
        if (!this.$container) return;
        // 每次隐藏都清空内 消息内容
        this.$container.innerHTML = '';
        Array.from(((_this_$popupContainer = this.$popupContainer) == null ? void 0 : _this_$popupContainer.classList) || []).forEach(function(className) {
            var regex = new RegExp("^" + PREFIX_CLASS + "-has-message", 'ig');
            if (regex.test(className)) {
                _this.$popupContainer.classList.remove(className);
            }
        });
        Control.prototype.hide.call(this);
    };
    _proto._getIcon = function _getIcon(type) {
        var icon = IconComponents.infoCircleOutLined();
        switch(type){
            case 'warn':
                icon = IconComponents.warnCircleOutLined();
                break;
            case 'error':
                icon = IconComponents.closeCircleOutLined();
                break;
            default:
                icon = IconComponents.infoCircleOutLined();
        }
        return icon;
    };
    return Message;
}(Control);

function _defineProperties$a(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$a(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$a(Constructor.prototype, protoProps);
    return Constructor;
}
function _extends$z() {
    _extends$z = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$z.apply(this, arguments);
}
function _inherits$w(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$w(subClass, superClass);
}
function _set_prototype_of$w(o, p) {
    _set_prototype_of$w = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$w(o, p);
}
/**
 * 播放/暂停控件
 * @category Control
 */ var Play = /*#__PURE__*/ function(Control) {
    _inherits$w(Play, Control);
    function Play(options) {
        var _this;
        _this = Control.call(this, _extends$z({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'play'
        })) || this, _this._playing = false;
        _this._options = options;
        _this._playing = !!options.props.playing;
        _this.on(EVENTS.play, function(playing) {
            if (_this._playing !== playing) {
                _this._playing = playing;
                _this._render();
            }
        });
        _this._render();
        return _this;
    }
    var _proto = Play.prototype;
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        this._playing = !this._playing;
        this.emit(EVENTS.control.play, this._playing);
        this._options.onClick == null ? void 0 : this._options.onClick.call(this._options, e, this._playing);
        this._render();
    };
    _proto._render = function _render() {
        if (this._playing) {
            var _this_locale;
            this.$container.innerHTML = IconComponents.play({
                title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_PLAY
            });
        } else {
            var _this_locale1;
            this.$container.innerHTML = IconComponents.pause({
                title: (_this_locale1 = this.locale) == null ? void 0 : _this_locale1.BTN_PAUSE
            });
        }
    };
    _create_class$a(Play, [
        {
            key: "playing",
            get: /**
   * 播放状态
   */ function get() {
                return this._playing;
            }
        }
    ]);
    return Play;
}(Control);

/**
 * 节流函数
 * @param {Function} func
 * @param {number} wait
 * @typeParam T - 函数类型
 * @returns {Function}
 */ // eslint-disable-next-line @typescript-eslint/ban-types
function throttle(func, wait) {
    var timeout = null;
    var lastCall = 0;
    return function() {
        var _this = this;
        for(var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++){
            args[_key] = arguments[_key];
        }
        var now = Date.now();
        var remaining = wait - (now - lastCall);
        if (remaining <= 0) {
            lastCall = now;
            func.apply(this, args);
        } else if (!timeout) {
            timeout = setTimeout(function() {
                lastCall = Date.now();
                timeout = null;
                func.apply(_this, args);
            }, remaining);
        }
    };
}

function _array_like_to_array$2(arr, len) {
    if (len == null || len > arr.length) len = arr.length;
    for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
    return arr2;
}
function _create_for_of_iterator_helper_loose$2(o, allowArrayLike) {
    var it = typeof Symbol !== "undefined" && o[Symbol.iterator] || o["@@iterator"];
    if (it) return (it = it.call(o)).next.bind(it);
    if (Array.isArray(o) || (it = _unsupported_iterable_to_array$2(o)) || allowArrayLike) {
        if (it) o = it;
        var i = 0;
        return function() {
            if (i >= o.length) return {
                done: true
            };
            return {
                done: false,
                value: o[i++]
            };
        };
    }
    throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function _unsupported_iterable_to_array$2(o, minLen) {
    if (!o) return;
    if (typeof o === "string") return _array_like_to_array$2(o, minLen);
    var n = Object.prototype.toString.call(o).slice(8, -1);
    if (n === "Object" && o.constructor) n = o.constructor.name;
    if (n === "Map" || n === "Set") return Array.from(n);
    if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array$2(o, minLen);
}
/**
 * 工具类
 * @category Util
 */ var Utils = /*#__PURE__*/ function() {
    function Utils() {}
    // /(phone|pad|pod|iPhone|iPod|ios|iPad|Android|Mobile|BlackBerry|IEMobile|MQQBrowser|JUC|Fennec|wOSBrowser|BrowserNG|WebOS|Symbian|Windows Phone|Opera Mini)/i.test(navigator?.userAgent) ||
    // (/Macintosh/i.test(navigator?.userAgent) && navigator?.maxTouchPoints > 1); // iPad 支持多点触控;
    /**
   * 监听手机旋转, 参考 {@link https://developer.mozilla.org/zh-CN/docs/Web/API/Screen/orientation}
   * @param {OrientationChangeCallback} change 手机旋转回调
   * @returns {[ScreenOrientation, CleanUpScreenOrientationFun]} [第一次的结果， 事件移除]
   *
   * @example
   * ```ts
   * const [orientation, cleanUp] = Utils.orientationEventListener((orientation) => {
   *    console.log("orientation", orientation)
   * })
   *
   * console.log("orientation", orientation)
   * // 清除监听
   * cleanUp()
   * ```
   */ // prettier-ignore
    Utils.orientationEventListener = function orientationEventListener(change) {
        var _orientationTimer = null;
        var getOrientation = function getOrientation() {
            var _screen, _window;
            // 现代浏览器方案
            if ((_screen = screen) == null ? void 0 : _screen.orientation) {
                // https://developer.mozilla.org/zh-CN/docs/Web/API/Screen/orientation
                return {
                    angle: screen.orientation.angle,
                    type: screen.orientation.type || screen.mozOrientation || screen.msOrientation
                };
            }
            // 旧版浏览器回退方案
            if (typeof ((_window = window) == null ? void 0 : _window.orientation) !== "undefined") {
                // window.orientation 的值：
                // 0：竖屏
                // 90：向左旋转到横屏
                // -90：向右旋转到横屏
                // 180：倒立竖屏（部分设备不支持）
                var angle = window.orientation; // -90, 0, 90
                return {
                    angle: angle >= 0 ? angle : 360 + angle,
                    type: Math.abs(angle) === 90 ? "landscape" : "portrait"
                };
            }
            if (Utils.isMobile) {
                // 最终回退方案
                return {
                    angle: window.innerWidth > window.innerHeight ? 90 : 0,
                    type: window.innerWidth > window.innerHeight ? "landscape" : "portrait"
                };
            }
            return {
                angle: 0,
                type: "unknow"
            };
        };
        var orientation = getOrientation();
        // 监听变化（兼容写法）
        var onOrientationChange = function onOrientationChange() {
            var newOrientation = getOrientation == null ? void 0 : getOrientation();
            // console.log("onOrientationChange", newOrientation, orientation)
            // prettier-ignore
            if (newOrientation.angle !== orientation.angle || newOrientation.type !== orientation.type) {
                change == null ? void 0 : change(newOrientation);
                orientation = newOrientation;
            }
        };
        var onResize = function onResize() {
            // 防抖处理
            if (_orientationTimer) clearTimeout(_orientationTimer);
            if (onOrientationChange) _orientationTimer = setTimeout(onOrientationChange, 200);
        };
        // 现代浏览器：优先使用 screen.orientation API
        if (screen.orientation) {
            screen.orientation.addEventListener("change", onOrientationChange);
        } else if ("onorientationchange" in window) {
            // iOS/旧Android：使用 window.orientation + orientationchange 事件
            window.addEventListener("orientationchange", onOrientationChange);
        } else if (Utils.isMobile) {
            // 优先判断是否是移动端
            // 桌面端：通过 resize 事件 + 宽高比判断
            window.addEventListener("resize", onResize);
        }
        // 极端兼容：结合 CSS 媒体查询 window.matchMedia('(orientation: portrait)')
        return [
            orientation,
            function() {
                // 现代浏览器：优先使用 screen.orientation API
                if (screen.orientation && onOrientationChange) {
                    screen.orientation.removeEventListener("change", onOrientationChange);
                } else if ("onorientationchange" in window && onOrientationChange) {
                    // iOS/旧Android：使用 window.orientation + orientationchange 事件
                    window.removeEventListener("orientationchange", onOrientationChange);
                } else if (Utils.isMobile) {
                    // 优先判断是否是移动端
                    window.removeEventListener("resize", onResize);
                }
                onOrientationChange = null;
                onResize = null;
                getOrientation = null;
                if (_orientationTimer) {
                    clearTimeout(_orientationTimer);
                    _orientationTimer = null;
                }
            }
        ];
    };
    /**
   * 监听节点尺寸变化， 参考 {@link https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver}
   * @param {Element} node
   * @param callback
   * @returns {CleanUpResizeObserver}
   * @example
   * ```ts
   * const [unobserve, disconnect] = Utils.resizeObserver(node, (entries, observer) => {});
   *
   * // 移除监听
   * unobserve()
   * ```
   */ // prettier-ignore
    Utils.resizeObserver = function resizeObserver(node, callback) {
        // prettier-ignore
        var observerFn = function observerFn(entries, observer) {
            for(var _iterator = _create_for_of_iterator_helper_loose$2(entries), _step; !(_step = _iterator()).done;){
                var entry = _step.value;
                if (entry.target === node) {
                    if (callback) callback(entries, observer);
                }
            }
        };
        var observer = new ResizeObserver(throttle(observerFn, 50));
        observer.observe(node);
        return {
            unobserve: function unobserve() {
                try {
                    // Proxy 代理的对象执行会报错
                    observer == null ? void 0 : observer.unobserve(node);
                } catch (error) {
                }
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                observerFn = null;
            },
            disconnect: function disconnect() {
                observer == null ? void 0 : observer.disconnect();
                observer = null;
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                observerFn = null;
            }
        };
    };
    return Utils;
}();
// 不要使用 window, 如果在 worker 中会报错
/**
   * 判断是否是移动端, (iPadOS 13+ 移除了 "iPad" 标识)
   * @example
   * ```ts
   * Utils.isMobile  // true | false
   * ```
   */ Utils.isMobile = utilsTools.isMobile();

function _defineProperties$9(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$9(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$9(Constructor.prototype, protoProps);
    return Constructor;
}
var PROGRESS_DEFAULT_OPTIONS = {
    step: 0.01,
    range: [
        0,
        1
    ],
    draggable: true,
    disabled: false,
    showPercent: false,
    showPlus: false,
    showMinus: false,
    isRotated: false,
    onChange: function onChange() {
    /* no-op */ },
    renderText: function renderText(_, percent) {
        return (percent * 100).toFixed(0);
    }
};
/**
 * 进度条
 *
 * @category Control
 * @example
 * ```ts
 * const progress = new Progress({
 *   container: document.getElementById('progress-container'),
 *   step: 0.01,
 *   range: [0, 1],
 *   onChange: (value, range) => {
 *     console.log(`Progress changed: ${value}, Range: ${range}`);
 *  },
 *  defaultValue: 0.5,
 *  draggable: true,
 *  disabled: false,
 * })
 */ var Progress = /*#__PURE__*/ function() {
    function Progress(options) {
        var _this_options_defaultValue;
        var _this_options_range;
        this._percent = 0;
        this._value = 0;
        this._disabled = false;
        this._delegateSliderMouseDown = null;
        this._delegateSliderHandleMouseDown = null;
        this._delegateProgressMouseDown = null;
        this._delegatePlusClick = null;
        this._delegateMinusClick = null;
        this._isRotated = false;
        this.options = Object.assign({}, PROGRESS_DEFAULT_OPTIONS, options);
        if (((_this_options_range = this.options.range) == null ? void 0 : _this_options_range.length) !== 2) {
            throw new Error('Progress range must be an array with two elements.');
        }
        if (this.options.range[0] >= this.options.range[1]) {
            throw new Error('Progress range first element must be less than the second element.');
        }
        this._isRotated = this.options.isRotated || false;
        this.$container = options.container;
        this._render();
        this._eventListeners();
        var value = (_this_options_defaultValue = this.options.defaultValue) != null ? _this_options_defaultValue : this.options.range[0]; // 设置默认值
        this._value = +value.toFixed(2); // 保留两位小数
        // prettier-ignore
        this._percent = +((value - this.options.range[0]) / (this.options.range[1] - this.options.range[0])).toFixed(2);
        this._updateUI();
        this.disabled = this.options.disabled;
    }
    var _proto = Progress.prototype;
    /**
   * 是否旋转了
   * @param rotated
   */ _proto.isRotate = function isRotate(rotated) {
        this._isRotated = rotated;
    };
    /**
   * 销毁 Progress 实例，移除事件监听器
   * @returns {void}
   * @memberof Progress
   * @example
   * ```ts
   * progress.destroy();
   * ```
   */ _proto.destroy = function destroy() {
        var _this__delegateSliderMouseDown_destroy, _this__delegateSliderMouseDown, _this__delegateSliderHandleMouseDown_destroy, _this__delegateSliderHandleMouseDown, _this__delegateProgressMouseDown_destroy, _this__delegateProgressMouseDown, _this__delegatePlusClick_destroy, _this__delegatePlusClick, _this__delegateMinusClick_destroy, _this__delegateMinusClick;
        (_this__delegateSliderMouseDown = this._delegateSliderMouseDown) == null ? void 0 : (_this__delegateSliderMouseDown_destroy = _this__delegateSliderMouseDown.destroy) == null ? void 0 : _this__delegateSliderMouseDown_destroy.call(_this__delegateSliderMouseDown);
        this._delegateSliderMouseDown = null;
        (_this__delegateSliderHandleMouseDown = this._delegateSliderHandleMouseDown) == null ? void 0 : (_this__delegateSliderHandleMouseDown_destroy = _this__delegateSliderHandleMouseDown.destroy) == null ? void 0 : _this__delegateSliderHandleMouseDown_destroy.call(_this__delegateSliderHandleMouseDown);
        this._delegateSliderHandleMouseDown = null;
        (_this__delegateProgressMouseDown = this._delegateProgressMouseDown) == null ? void 0 : (_this__delegateProgressMouseDown_destroy = _this__delegateProgressMouseDown.destroy) == null ? void 0 : _this__delegateProgressMouseDown_destroy.call(_this__delegateProgressMouseDown);
        this._delegateProgressMouseDown = null;
        (_this__delegatePlusClick = this._delegatePlusClick) == null ? void 0 : (_this__delegatePlusClick_destroy = _this__delegatePlusClick.destroy) == null ? void 0 : _this__delegatePlusClick_destroy.call(_this__delegatePlusClick);
        this._delegatePlusClick = null;
        (_this__delegateMinusClick = this._delegateMinusClick) == null ? void 0 : (_this__delegateMinusClick_destroy = _this__delegateMinusClick.destroy) == null ? void 0 : _this__delegateMinusClick_destroy.call(_this__delegateMinusClick);
        this._delegateMinusClick = null;
        if (this.$content) this.$container.removeChild(this.$content);
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        this.$content = null;
    };
    _proto._updateValuePercent = function _updateValuePercent(type, value) {
        if (type === 'percent') {
            if (value < 0 || value > 1) {
                return;
            }
            if (this._percent !== value) {
                this._percent = +value.toFixed(2);
                // this._value = +(this.options.range[0] + (this.options.range[1] - this.options.range[0]) * this._percent).toFixed(2);
                this._convertPercentToValue(this._percent);
                // 更新进度条的值和百分比
                this.options.onChange == null ? void 0 : this.options.onChange.call(this.options, this._value, this._percent, this.options.range);
                this._updateUI();
            }
        } else if (type === 'value') {
            if (value < this.options.range[0] || value > this.options.range[1]) {
                return;
            }
            if (this._value !== value) {
                this._value = +value.toFixed(2); // 保留两位小数
                // prettier-ignore
                this._convertValueToPercent(this._value);
                // 更新进度条的值和百分比
                this.options.onChange == null ? void 0 : this.options.onChange.call(this.options, this._value, this._percent, this.options.range);
                this._updateUI();
            }
        }
    };
    _proto._convertPercentToValue = function _convertPercentToValue(percent) {
        this._value = +(this.options.range[0] + (this.options.range[1] - this.options.range[0]) * percent).toFixed(2);
    };
    _proto._convertValueToPercent = function _convertValueToPercent(value) {
        this._percent = +((value - this.options.range[0]) / (this.options.range[1] - this.options.range[0])).toFixed(2);
    };
    _proto._render = function _render() {
        var _this_options_className;
        this.$content = document.createElement('div');
        this.$content.className = PREFIX_CLASS + "-progress " + ((_this_options_className = this.options.className) != null ? _this_options_className : '');
        this.$content.innerHTML = (this.options.showPercent ? '<div class="' + PREFIX_CLASS + '-progress-text">' + (this.options.renderText == null ? void 0 : this.options.renderText.call(this.options, this._value, this._percent, this.options.range)) + "</div>" : '') + "\n            " + (this.options.showPlus ? '<div class="' + PREFIX_CLASS + '-progress-plus">\n              ' + IconComponents.plusCircle() + "\n            </div>" : '') + '\n            <div class="' + PREFIX_CLASS + '-progress-slider">\n                <div class="' + PREFIX_CLASS + '-progress-slider-fill"></div>\n                <div class="' + PREFIX_CLASS + '-progress-slider-handle" style="top: 100%"></div>\n            </div>\n            ' + (this.options.showMinus ? '<div class="' + PREFIX_CLASS + '-progress-minus">\n            ' + IconComponents.minusCircle() + "\n            </div>" : '');
        this.$container.appendChild(this.$content);
    };
    _proto._updateUI = function _updateUI() {
        // 销毁后 $content 已被置空，不再更新 UI
        var $progress = this.$content;
        if (!$progress) return;
        $progress == null ? void 0 : $progress.setAttribute('data-value', this._value + '');
        // prettier-ignore
        if ($progress.querySelector("." + PREFIX_CLASS + "-progress-slider-fill")) {
            var percent = +(this._percent * 100).toFixed(0);
            if (this.options.showPercent) {
                $progress.querySelector("." + PREFIX_CLASS + "-progress-text").innerHTML = this.options.renderText == null ? void 0 : this.options.renderText.call(this.options, this._value, this._percent, this.options.range);
            }
            $progress.querySelector("." + PREFIX_CLASS + "-progress-slider-fill").style.height = percent + '%';
            $progress.querySelector("." + PREFIX_CLASS + "-progress-slider-handle").style.top = 100 - percent + '%';
        }
    };
    _proto._eventListeners = function _eventListeners() {
        var _this = this;
        var mousedownName = window.PointerEvent ? 'pointerdown' : 'mousedown';
        // prettier-ignore
        this._delegateSliderMouseDown = delegate(this.$content, "." + PREFIX_CLASS + "-progress-slider", mousedownName, function(e) {
            var // 垂直方向Y轴是反的，所以用高度减去点击位置
            _this_options_onProgressClick, _this_options;
            e.stopPropagation();
            if (e.delegateTarget.classList.contains("" + PREFIX_CLASS + "-disabled") || _this._disabled) {
                return;
            }
            // prettier-ignore
            var rect = _this.$content.querySelector("." + PREFIX_CLASS + "-progress-slider").getBoundingClientRect();
            var percent = 0;
            // 兼容移动端节点旋转 90度角
            if (Utils.isMobile && _this._isRotated) {
                var positionToBottomLen = Math.max(0, Math.min(e.clientX - rect.x, rect.width));
                // 注意：分母是宽
                percent = +(positionToBottomLen / rect.width).toFixed(2);
            } else {
                var positionToBottomLen1 = Math.max(0, Math.min(rect.height - (e.clientY - rect.y), rect.height));
                percent = +(positionToBottomLen1 / rect.height).toFixed(2);
            }
            _this._convertPercentToValue(percent);
            (_this_options = _this.options) == null ? void 0 : (_this_options_onProgressClick = _this_options.onProgressClick) == null ? void 0 : _this_options_onProgressClick.call(_this_options, _this._value, percent, _this.options.range);
            // prettier-ignore
            _this.percent = percent;
        });
        // prettier-ignore
        this._delegateSliderHandleMouseDown = delegate(this.$content, "." + PREFIX_CLASS + "-progress-slider-handle", mousedownName, function(e) {
            e.stopPropagation();
            if (!_this.options.draggable) {
                return;
            }
            if (e.delegateTarget.classList.contains("" + PREFIX_CLASS + "-disabled") || _this._disabled) {
                return;
            }
            var startY = _this._isRotated ? e.clientX : e.clientY;
            var startHeight = _this.$content.querySelector("." + PREFIX_CLASS + "-progress-slider-fill").offsetHeight;
            var sliderHeight = _this.$content.querySelector("." + PREFIX_CLASS + "-progress-slider").offsetHeight;
            var handleMouseMove = throttle(function(e) {
                e.stopPropagation();
                if (!_this.options.draggable || _this._disabled) {
                    return;
                }
                var deltaY = startY - (_this._isRotated ? e.clientX : e.clientY); // 注意垂直方向Y轴是反的
                var newHeight = startHeight + (_this._isRotated ? -deltaY : deltaY);
                newHeight = Math.max(0, Math.min(newHeight, sliderHeight));
                // prettier-ignore
                _this.percent = +(newHeight / sliderHeight).toFixed(2);
            }, 20);
            var $container = _this.$content;
            var mousemoveName = window.PointerEvent ? 'pointermove' : 'mousemove';
            var mouseupName = window.PointerEvent ? 'pointerup' : 'mouseup';
            var mouseleaveName = window.PointerEvent ? 'pointerleave' : 'mouseleave';
            function handleMouseUp() {
                $container.removeEventListener(mousemoveName, handleMouseMove);
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                handleMouseMove = null;
                $container.removeEventListener(mouseupName, handleMouseUp);
                $container.removeEventListener(mouseleaveName, handleMouseUp);
            }
            $container.addEventListener(mousemoveName, handleMouseMove);
            $container.addEventListener(mouseupName, handleMouseUp);
            $container.addEventListener(mouseleaveName, handleMouseUp);
        });
        // plug
        if (this.options.showPlus) {
            var clickName = window.PointerEvent ? 'pointerdown' : 'click';
            this._delegatePlusClick = delegate(this.$content, "." + PREFIX_CLASS + "-progress-plus", clickName, function(e) {
                e.stopPropagation();
                if (e.delegateTarget.classList.contains("" + PREFIX_CLASS + "-disabled") || _this._disabled) {
                    return;
                }
                var value = _this._value + _this.options.step;
                if (value <= _this.options.range[1]) {
                    _this.value = value;
                } else {
                    _this.value = _this.options.range[1];
                }
                _this.options.onPlusClick == null ? void 0 : _this.options.onPlusClick.call(_this.options, _this.value, _this.percent, _this.options.range);
            });
        }
        // minus
        if (this.options.showMinus) {
            var clickName1 = window.PointerEvent ? 'pointerdown' : 'click';
            // prettier-ignore
            this._delegateMinusClick = delegate(this.$content, "." + PREFIX_CLASS + "-progress-minus", clickName1, function(e) {
                e.stopPropagation();
                if (e.delegateTarget.classList.contains("" + PREFIX_CLASS + "-disabled") || _this._disabled) {
                    return;
                }
                var value = _this._value - _this.options.step;
                if (value >= _this.options.range[0]) {
                    _this.value = value;
                } else {
                    _this.value = _this.options.range[0];
                }
                _this.options.onMinusClick == null ? void 0 : _this.options.onMinusClick.call(_this.options, _this.value, _this.percent, _this.options.range);
            }, true);
        }
        [
            'mousedown',
            'touchstart',
            'touchmove',
            'dblclick'
        ].forEach(function(name) {
            delegate(_this.$container, "." + PREFIX_CLASS + "-progress", name, function(e) {
                e.stopPropagation();
                e.preventDefault(); // 阻止默认的触摸行为
            });
        });
    };
    _create_class$9(Progress, [
        {
            key: "disabled",
            get: function get() {
                return this._disabled;
            },
            set: function set(disabled) {
                this._disabled = disabled;
            }
        },
        {
            key: "value",
            get: /**
   * 获取进度条值
   * @returns {number} 当前进度条值
   * @example
   * ```ts
   * const value = progress.value; // 获取当前进度条值
   * console.log(value); // 输出值
   * ```
   */ function get() {
                return this._value; //
            },
            set: function set(value) {
                this._updateValuePercent('value', value);
            }
        },
        {
            key: "percent",
            get: /**
   * 获取进度百分比
   * @returns {number}   当前进度条百分比
   * @example
   * ```ts
   * const percent = progress.percent; // 获取当前进度条百分比
   * console.log(percent); // 输出百分比
   * ```
   */ function get() {
                return this._percent;
            },
            set: function set(percent) {
                this._updateValuePercent('percent', percent);
            }
        }
    ]);
    return Progress;
}();

function _defineProperties$8(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$8(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$8(Constructor.prototype, protoProps);
    return Constructor;
}
function _extends$y() {
    _extends$y = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$y.apply(this, arguments);
}
function _inherits$v(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$v(subClass, superClass);
}
function _set_prototype_of$v(o, p) {
    _set_prototype_of$v = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$v(o, p);
}
var VOLUME_DEFAULT_OPTIONS = {
    volume: 0.8,
    muted: false,
    open: false,
    trigger: 'hover',
    onOpenChange: function onOpenChange() {},
    onChange: function onChange() {}
};
/**
 * 音量调节控件
 * @category Control
 */ var Volume = /*#__PURE__*/ function(Control) {
    _inherits$v(Volume, Control);
    function Volume(options) {
        if (options === void 0) options = {};
        var _this;
        var _this__options_props, _this__options_props1, _this__options_props2, _this__options_props3;
        _this = Control.call(this, _extends$y({}, options, {
            tagName: 'span',
            classNameSuffix: 'volume',
            controlType: 'button'
        })) || this, _this._muted = false, _this._volume = 0, /** 用来记录静音前的音量 */ _this._lastVolume = 0, /** 音量进度条实例 @private */ _this._progress = null;
        _this._options = deepmerge(VOLUME_DEFAULT_OPTIONS, options, {
            clone: false
        });
        // console.warn('==== Volume options', this._options);
        _this._render();
        // prettier-ignore
        _this._volume = ((_this__options_props = _this._options.props) == null ? void 0 : _this__options_props.volume) >= 1 ? 1 : ((_this__options_props1 = _this._options.props) == null ? void 0 : _this__options_props1.volume) <= 0 ? 0 : +((_this__options_props2 = _this._options.props) == null ? void 0 : _this__options_props2.volume.toFixed(2)); // 音量范围 [0-1]
        _this._lastVolume = _this._volume;
        _this._muted = !!((_this__options_props3 = _this._options.props) == null ? void 0 : _this__options_props3.muted) || false;
        // 轻应用私有暂时不支持调节音量
        if (!(Utils.isMobile || _this._options.PLAY_TYPE === 'ezopen' || _this._options.PLAY_TYPE === 'ezhls')) {
            var _this__options_props4, _this__options_props5;
            _this.picker = new Picker(_this.$container, {
                getPopupContainer: function getPopupContainer() {
                    return _this.$container;
                },
                trigger: _this._options.trigger,
                // trigger: "click",
                open: _this._options.open,
                offset: [
                    0,
                    -10
                ],
                placement: 'top',
                onOpenChange: function onOpenChange(open) {
                    _this._options.onOpenChange == null ? void 0 : _this._options.onOpenChange.call(_this._options, open, _this._muted ? _this._lastVolume : _this.volume, _this._muted);
                    // prettier-ignore
                    _this.emit(EVENTS.control.volumePanelOpenChange, open, _this._lastVolume, _this._muted);
                }
            });
            _this._progress = new Progress({
                container: _this.picker.$body,
                defaultValue: ((_this__options_props4 = _this._options.props) == null ? void 0 : _this__options_props4.muted) ? 0 : (_this__options_props5 = _this._options.props) == null ? void 0 : _this__options_props5.volume,
                range: [
                    0,
                    1
                ],
                step: 0.1,
                showPercent: true,
                className: "" + PREFIX_CLASS + "-volume-progress",
                // 为了解决点击进度调取消静音
                onProgressClick: function onProgressClick() {
                    _this.muted = false;
                },
                onChange: function onChange(value) {
                    if (value !== _this._volume) _this.volume = value;
                }
            });
        }
        _this._updateUI();
        _this._addEventListener();
        _this.on(EVENTS.audioCodecUnsupported, function(flag) {
            // console.warn('audio codec unsupported', flag);
            flag = flag != null ? flag : true;
            _this.disabled = flag;
        });
        _this.on(EVENTS.volumechange, function(volume, muted) {
            // 接收
            if (_this._muted !== muted) _this.muted = muted;
            if (_this._lastVolume !== volume) _this.volume = volume;
        });
        return _this;
    }
    var _proto = Volume.prototype;
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        var _this__progress_destroy, _this__progress, _this_picker;
        (_this__progress = this._progress) == null ? void 0 : (_this__progress_destroy = _this__progress.destroy) == null ? void 0 : _this__progress_destroy.call(_this__progress);
        this._progress = null;
        (_this_picker = this.picker) == null ? void 0 : _this_picker.destroy();
        this.picker = null;
        Control.prototype.destroy.call(this);
    };
    _proto._toggleMute = function _toggleMute() {
        if (this.disabled) return;
        // 如果当前音量为 0， 再次点击时候，恢复音量 为初始化设置的值， 如果值为 0 ，默认设置为 0.5
        if (this._lastVolume === 0) {
            var _this__options_props;
            this.volume = ((_this__options_props = this._options.props) == null ? void 0 : _this__options_props.volume) || 0.5;
            // 取消静音
            this.muted = false;
            return;
        }
        if (this.muted) {
            // 取消静音
            this.muted = false;
        } else {
            // 静音
            this.muted = true;
        }
    };
    _proto._updateUI = function _updateUI() {
        // 控件销毁后 $container 已被置空，不再更新图标状态
        if (!this.$container) return;
        this._$content.classList.remove(PREFIX_CLASS + '-icon-volume-muted');
        this._$content.classList.remove(PREFIX_CLASS + '-icon-volume-zero');
        this._$content.classList.remove(PREFIX_CLASS + '-icon-volume-low');
        this._$content.classList.remove(PREFIX_CLASS + '-icon-volume-high');
        if (this._muted) {
            var // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            _this_locale, _this;
            this._volume = 0;
            this._$content.classList.add(PREFIX_CLASS + '-icon-volume-muted');
            this._$content.setAttribute('title', ((_this = this) == null ? void 0 : (_this_locale = _this.locale) == null ? void 0 : _this_locale.BTN_MUTED) || 'muted');
        } else {
            var // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            _this_locale1, _this1;
            this._$content.classList.remove(PREFIX_CLASS + '-icon-volume-muted');
            if (this._volume === 0) {
                this._$content.classList.add(PREFIX_CLASS + '-icon-volume-zero');
            } else if (this._volume <= 0.5) {
                this._$content.classList.add(PREFIX_CLASS + '-icon-volume-low');
            } else {
                this._$content.classList.add(PREFIX_CLASS + '-icon-volume-high');
            }
            this._$content.setAttribute('title', ((_this1 = this) == null ? void 0 : (_this_locale1 = _this1.locale) == null ? void 0 : _this_locale1.BTN_VOLUME) || 'volume');
        }
    };
    _proto._render = function _render() {
        var _this_locale;
        this.$container.innerHTML = IconComponents.volume({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_VOLUME
        });
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick() {
    // this._options.onClick?.(e);
    };
    _proto._addEventListener = function _addEventListener() {
        var _this = this;
        // 这里不要用 click 事件，因为拖动音量大小时鼠标移动到图标上会触发 click
        // prettier-ignore
        delegate(this.$container, "." + PREFIX_CLASS + "-control-volume", "mousedown", function() {
            // 禁用判断交给 _toggleMute 里的 this.disabled（状态是权威来源，
            // class 只是它的呈现），避免两处各判一遍
            _this._toggleMute();
        });
    };
    _create_class$8(Volume, [
        {
            key: "muted",
            get: /**
   * 是否静音
   */ function get() {
                return this._muted;
            },
            set: function set(muted) {
                if (this._muted !== muted) {
                    if (muted) {
                        // 取消静音恢复UI
                        this._volume = 0;
                        if (this._progress) this._progress.value = 0;
                    } else {
                        // 取消静音恢复UI
                        this._volume = this._lastVolume;
                        if (this._progress) this._progress.value = this._lastVolume;
                    }
                    this._muted = muted;
                    this._options.onChange == null ? void 0 : this._options.onChange.call(this._options, this.volume, muted);
                    this.emit(EVENTS.control.volumechange, this.volume, muted);
                }
                this._updateUI();
            }
        },
        {
            key: "volume",
            get: /**
   * 当前音量值（真实值 即使静音）
   */ function get() {
                return this._lastVolume;
            },
            set: function set(volume) {
                if (volume >= 0 && volume <= 1) {
                    var _volume = +volume.toFixed(2);
                    if (this._lastVolume !== _volume) {
                        this._volume = _volume;
                        this._lastVolume = this._volume;
                        if (this._progress) {
                            // 静音时进度条为 0
                            this._progress.value = this._muted ? 0 : _volume;
                        }
                        this._options.onChange == null ? void 0 : this._options.onChange.call(this._options, _volume, this._muted);
                        this.emit(EVENTS.control.volumechange, _volume, this._muted);
                    }
                    this._updateUI();
                }
            }
        },
        {
            key: "disabled",
            get: /**
   * 是否禁用
   */ function get() {
                return this._disabled;
            },
            set: function set(disabled) {
                this._disabled = disabled;
                if (this.picker) {
                    this.picker.disabled = disabled;
                }
                this._updateDisabledState(disabled);
            }
        },
        {
            key: "_$content",
            get: function get() {
                // prettier-ignore
                return this.$container.querySelector("." + PREFIX_CLASS + "-icon-volume");
            }
        }
    ]);
    return Volume;
}(Control);

function asyncGeneratorStep$a(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator$a(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep$a(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep$a(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _ts_generator$a(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
var FULLSCREEN_DEFAULT = {
    prefix: 'ezplayer'
};
var Provider = /*#__PURE__*/ function() {
    function Provider() {
        this.fullscreens = [];
    }
    var _proto = Provider.prototype;
    _proto.add = function add(element, onChange) {
        if (element) {
            var index = this.fullscreens.findIndex(function(item) {
                return item.element === element;
            });
            if (index >= 0) {
                var target = this.fullscreens[index];
                target.onChange = Array.isArray(target.onChange) ? target.onChange : [];
                if (!target.onChange.includes(onChange)) {
                    target.onChange.push(onChange);
                }
            } else {
                this.fullscreens.push({
                    element: element,
                    onChange: [
                        onChange
                    ]
                });
            }
        }
    };
    _proto.getChanges = function getChanges(element) {
        var item = this.fullscreens.find(function(item) {
            return item.element === element;
        });
        if (item) {
            return (item == null ? void 0 : item.onChange) || [];
        }
        return [];
    };
    _proto.remove = function remove(element, onChange) {
        var index = this.fullscreens.findIndex(function(item) {
            return item.element === element;
        });
        if (index >= 0) {
            var _this_fullscreens_index_onChange;
            var targetItem = (_this_fullscreens_index_onChange = this.fullscreens[index].onChange) == null ? void 0 : _this_fullscreens_index_onChange.find(function(item) {
                return item === onChange;
            });
            if (targetItem) {
                var _this_fullscreens_index_onChange1;
                var changes = (_this_fullscreens_index_onChange1 = this.fullscreens[index].onChange) == null ? void 0 : _this_fullscreens_index_onChange1.filter(function(change) {
                    return change !== targetItem;
                });
                this.fullscreens[index].onChange = changes;
            }
            if (!this.fullscreens[index].onChange || this.fullscreens[index].onChange && this.fullscreens[index].onChange.length === 0) {
                this.fullscreens.splice(index, 1);
            }
        }
    };
    Provider.getInstance = function getInstance() {
        if (!Provider.instance) {
            Provider.instance = new Provider();
        }
        return Provider.instance;
    };
    return Provider;
}();
// eslint-disable-next-line @typescript-eslint/naming-convention
var __fullscreenProvider__ = Provider.getInstance();
/**
 *
 * 全屏控制 {@link https://developer.mozilla.org/zh-CN/docs/Web/API/Fullscreen_API | 全屏 API}
 *
 * 依赖 screenfull {@link https://github.com/sindresorhus/screenfull}
 *
 * 移动端限制与注意:
 * 微信、支付宝等内置浏览器通常不支持标准全屏 API。
 * Safari（iOS）对全屏支持有限，只能视频元素全屏。
 * 建议：在支持的浏览器使用标准 API，其余可用“模拟全屏”方式（如遮罩、固定定位等）
 * 当前库仅支持 PC 端全屏，不支持移动端全屏(模拟全屏)
 *
 * ios 中浏览器横屏（旋转 90度 或 -90度）时，左右有有留白（空隙） 系统限制没法解决
 *
 * 部分 safari 浏览器在全屏状态下 再次调用全屏 screenfull.element 为 undefined, 避免同一个节点多次调用全屏操作
 *
 * 注意：不要让当前节点全屏后，在不取消的情况下，再去全屏其他节点
 *
 * @example
 * ```ts
 * const fullscreen = new Fullscreen(document.getElementById('container'),
 *  {
 *    onChange: () => {}
 *  }
 * )
 *
 * fullscreen.fullscreen()
 * fullscreen.exitFullscreen()
 * fullscreen.toggle()
 * fullscreen.destroy()
 * ```
 */ var Fullscreen$1 = /*#__PURE__*/ function() {
    function Fullscreen(container, options) {
        if (options === void 0) options = {};
        this._isCurrentFullscreen = false;
        this._isFullscreen = false;
        /** safari 浏览器在全屏状态下 再次调用全屏 screenfull.element 为 undefined, 记录上一次的全屏节点， 避免同一个节点多次调用全屏操作 */ this._currentFullscreenElementList = [];
        this.$container = container;
        this._options = Object.assign({}, FULLSCREEN_DEFAULT, options);
        if (this._options.onChange && Utils.isMobile) {
            __fullscreenProvider__.add(this.$container, this._options.onChange);
        }
        this._isFullscreen = !!this._options.isFullscreen;
        this._fullscreenchange2 = this._fullscreenchange2.bind(this);
        if (screenfull.isEnabled) {
            screenfull.on('change', this._fullscreenchange2);
        }
    }
    var _proto = Fullscreen.prototype;
    /**
   * 全屏
   * @returns Promise<void>
   */ _proto.fullscreen = function fullscreen() {
        return _async_to_generator$a(function() {
            return _ts_generator$a(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (!Utils.isMobile) return [
                            3,
                            1
                        ];
                        this._fullscreenchange(this.$container, true);
                        return [
                            3,
                            3
                        ];
                    case 1:
                        return [
                            4,
                            screenfull.request(this.$container)
                        ];
                    case 2:
                        // eslint-disable-next-line @typescript-eslint/return-await
                        return [
                            2,
                            _state.sent()
                        ];
                    case 3:
                        return [
                            2
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 退出全屏
   * @returns Promise<void>
   */ _proto.exitFullscreen = function exitFullscreen() {
        return _async_to_generator$a(function() {
            return _ts_generator$a(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (!Utils.isMobile) return [
                            3,
                            1
                        ];
                        this._fullscreenchange(this.$container, false);
                        return [
                            3,
                            3
                        ];
                    case 1:
                        if (!this._isFullscreen) return [
                            3,
                            3
                        ];
                        return [
                            4,
                            screenfull.exit()
                        ];
                    case 2:
                        // eslint-disable-next-line @typescript-eslint/return-await
                        return [
                            2,
                            _state.sent()
                        ];
                    case 3:
                        return [
                            2
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 全屏切换
   * @returns Promise<void>
   */ _proto.toggle = function toggle() {
        return _async_to_generator$a(function() {
            return _ts_generator$a(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (!Utils.isMobile) return [
                            3,
                            1
                        ];
                        this._fullscreenchange(this.$container, !this._isCurrentFullscreen);
                        return [
                            3,
                            3
                        ];
                    case 1:
                        return [
                            4,
                            screenfull.toggle(this.$container)
                        ];
                    case 2:
                        // eslint-disable-next-line @typescript-eslint/return-await
                        return [
                            2,
                            _state.sent()
                        ];
                    case 3:
                        return [
                            2
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 全屏监听销毁
   */ _proto.destroy = function destroy() {
        if (screenfull.isEnabled) {
            screenfull.off('change', this._fullscreenchange2);
        }
        if (Utils.isMobile && this._options.onChange) {
            __fullscreenProvider__.remove(this.$container, this._options.onChange);
        }
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        this._fullscreenchange2 = null;
    };
    /**
   * screenfull change event
   */ _proto._fullscreenchange2 = function _fullscreenchange2() {
        this._fullscreenchange();
    };
    // prettier-ignore
    _proto._fullscreenchange = function _fullscreenchange(element, isFullscreen) {
        var _this = this;
        // 全屏状态 `screenfull.isFullscreen === true`, 并且 `screenfull?.element === 当前节点` 才可以确定的当前节点是全屏状态 （Safari同一个节点多次全屏 screenfull?.element === null）
        // 退出全屏状态 screenfull.isFullscreen === false 全部退出（没有节点处于全屏状态）
        this._isFullscreen = screenfull.isFullscreen;
        if (element) {
            // 移动端 模拟全屏
            this._isCurrentFullscreen = !!isFullscreen;
            this._currentFullscreenElementList = [];
        } else if (this._isFullscreen) {
            // 浏览器标准 api 触发, 获取当前全屏元素
            var targetElement = screenfull.element;
            var index1 = this._currentFullscreenElementList.indexOf(targetElement);
            if (targetElement && index1 === -1) {
                this._currentFullscreenElementList.unshift(targetElement);
            } else if (targetElement && index1 >= 1) {
                // FIXME:当已经全屏的节点 不在第一个位置，然后调用全屏api使其在第一个位置, 这里的处理就会有问题，因为多个节点同时处于全屏状态，已经全屏的节点（不是最上层）再次全屏获取的
                // 第一个位置节点退出全屏 （退出只能从第一个位置一次退出或 ESC 全部退出）
                this._currentFullscreenElementList.shift();
            } else ;
            var containerIndex = this._currentFullscreenElementList.indexOf(this.$container);
            // 当 $container 已经全屏，但是不在最上层时， this._isCurrentFullscreen 可能会为false
            this._isCurrentFullscreen = containerIndex >= 0;
        } else {
            this._isCurrentFullscreen = false;
            this._currentFullscreenElementList = [];
        }
        if (this._isCurrentFullscreen) {
            var _this_$container;
            (_this_$container = this.$container) == null ? void 0 : _this_$container.classList.add("" + this._options.prefix + "-fullscreen");
        } else {
            var _this_$container1, // 全局全屏
            _this_$container2;
            (_this_$container1 = this.$container) == null ? void 0 : _this_$container1.classList.remove("" + this._options.prefix + "-fullscreen");
            (_this_$container2 = this.$container) == null ? void 0 : _this_$container2.classList.remove("" + this._options.prefix + "-global-fullscreen");
        }
        if (Utils.isMobile) {
            // 移动端的全屏是模拟的
            // 全屏或退出全屏都会触发 change
            __fullscreenProvider__.getChanges(this.$container).forEach(function(change) {
                change({
                    // safari 浏览器在全屏状态下 再次调用全屏 screenfull.element 为 undefined
                    // element 和 isFullscreen 为了兼容给移动端 （移动端一般不采用浏览器系统全屏， 其实就是旋转90度）
                    isCurrentFullscreen: _this._isCurrentFullscreen,
                    /** 记录浏览器系统全屏与否 */ isFullscreen: _this._isFullscreen,
                    isMobile: Utils.isMobile
                });
            });
        } else {
            // 非移动端 默认监听浏览器系统全屏change事件
            this._options.onChange == null ? void 0 : this._options.onChange.call(this._options, {
                // safari 浏览器在全屏状态下 再次调用全屏 screenfull.element 为 undefined
                // element 和 isFullscreen 为了兼容给移动端 （移动端一般不采用浏览器系统全屏， 其实就是旋转90度）
                isCurrentFullscreen: this._isCurrentFullscreen,
                /** 记录浏览器系统全屏与否 */ isFullscreen: this._isFullscreen,
                isMobile: Utils.isMobile
            });
        }
        // $__FULLSCREEN_ELEMENT_CHANGE__$.forEach((item) => {
        //   if (item.element === this.$container) {
        //   }
        // })
        if (Utils.isMobile) {
            // 移动端全屏在body 上添加 ezplayer-body-overflow-hide 类， 但是 sdk 不提供样式
            if (this._isCurrentFullscreen) {
                document.body.classList.add("" + this._options.prefix + "-body-mobile-noscroll");
            } else {
                document.body.classList.remove("" + this._options.prefix + "-body-mobile-noscroll");
            }
        }
    };
    return Fullscreen;
}();

function _extends$x() {
    _extends$x = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$x.apply(this, arguments);
}
function _inherits$u(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$u(subClass, superClass);
}
function _set_prototype_of$u(o, p) {
    _set_prototype_of$u = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$u(o, p);
}
/**
 * 全屏控件
 * @category Control
 */ var Fullscreen = /*#__PURE__*/ function(Control) {
    _inherits$u(Fullscreen, Control);
    function Fullscreen(options) {
        var _this;
        var _options_props, _this_options;
        _this = Control.call(this, _extends$x({
            tagName: 'span',
            classNameSuffix: 'fullscreen',
            controlType: 'button'
        }, options)) || this, /** 当前是否处于全屏状态 */ _this.isCurrentFullscreen = false;
        _this.options = options;
        _this.isCurrentFullscreen = !!((_options_props = options.props) == null ? void 0 : _options_props.isCurrentFullscreen);
        _this._$rootContainer = (_this_options = _this.options) == null ? void 0 : _this_options.rootContainer;
        if (!_this._$rootContainer) {
            throw new Error('Fullscreen option fullscreenContainer is required!');
        }
        _this._fullscreenChange = _this._fullscreenChange.bind(_this);
        _this._fullscreenUtil = new Fullscreen$1(_this._$rootContainer, {
            onChange: _this._fullscreenChange,
            isFullscreen: _this.isCurrentFullscreen
        });
        _this._render();
        _this._event();
        return _this;
    }
    var _proto = Fullscreen.prototype;
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        var _this__fullscreenUtil;
        // 重复 destroy 时 $container 已被 Control.destroy() 置空
        if (this.$container) this.$container.innerHTML = '';
        (_this__fullscreenUtil = this._fullscreenUtil) == null ? void 0 : _this__fullscreenUtil.destroy();
        this._fullscreenUtil = null;
        Control.prototype.destroy.call(this);
    };
    _proto._render = function _render() {
        if (Utils.isMobile) {
            var _this_locale;
            this.$container.innerHTML = IconComponents.mobileFullscreen({
                title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_FULLSCREEN
            });
        } else {
            var _this_locale1, _this_locale2;
            this.$container.innerHTML = IconComponents.exitFullscreen({
                title: (_this_locale1 = this.locale) == null ? void 0 : _this_locale1.BTN_EXIT_FULLSCREEN
            }) + IconComponents.fullscreen({
                title: (_this_locale2 = this.locale) == null ? void 0 : _this_locale2.BTN_FULLSCREEN
            });
        }
    };
    _proto._fullscreenChange = function _fullscreenChange(info) {
        this.isCurrentFullscreen = info.isCurrentFullscreen;
        this._render();
        this.options.onChange == null ? void 0 : this.options.onChange.call(this.options, info);
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick() {
        if (this.isCurrentFullscreen) {
            var _this__fullscreenUtil;
            (_this__fullscreenUtil = this._fullscreenUtil) == null ? void 0 : _this__fullscreenUtil.exitFullscreen();
        } else {
            var _this__fullscreenUtil1;
            (_this__fullscreenUtil1 = this._fullscreenUtil) == null ? void 0 : _this__fullscreenUtil1.fullscreen();
        }
    };
    _proto._event = function _event() {};
    return Fullscreen;
}(Control);

function _extends$w() {
    _extends$w = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$w.apply(this, arguments);
}
function _inherits$t(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$t(subClass, superClass);
}
function _set_prototype_of$t(o, p) {
    _set_prototype_of$t = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$t(o, p);
}
function _type_of$c(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/**
 * 回放类型切换（本地回放(sdk 卡)， 云存储回放， 云录制回放）控件
 * @category Control
 */ var Rec = /*#__PURE__*/ function(Control) {
    _inherits$t(Rec, Control);
    function Rec(options) {
        var _this;
        var _options_props;
        _this = Control.call(this, _extends$w({}, options, {
            tagName: 'div',
            controlType: 'block',
            classNameSuffix: 'rec'
        })) || this;
        _this._options = options;
        _this.recType = options.playType || ((_options_props = options.props) == null ? void 0 : _options_props.playType) || 'rec';
        _this._onClickIcon();
        _this._onDBlClick = _this._onDBlClick.bind(_this);
        _this.$container.addEventListener('dblclick', _this._onDBlClick);
        return _this;
    }
    var _proto = Rec.prototype;
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        var _this_$container, _this__delegation;
        (_this_$container = this.$container) == null ? void 0 : _this_$container.removeEventListener('dblclick', this._onDBlClick);
        (_this__delegation = this._delegation) == null ? void 0 : _this__delegation.destroy();
        this._delegation = null;
        Control.prototype.destroy.call(this);
    };
    /**
   * 更新控件配置：播放类型变化后同步当前回放类型的高亮
   */ _proto.updateOptions = function updateOptions(options) {
        if (options === void 0) options = {};
        var _options_playType;
        var _options_props;
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$c(options)) !== 'object') return;
        Control.prototype.updateOptions.call(this, options);
        this._options = _extends$w({}, this._options, options);
        var playType = (_options_playType = options.playType) != null ? _options_playType : (_options_props = options.props) == null ? void 0 : _options_props.playType;
        if (playType === 'rec' || playType === 'cloudRec' || playType === 'cloudRecord') {
            this.recType = playType;
            this._activeIcon(playType);
        }
    };
    /**
   * 添加回放类型图标
   * @param {string} id 回放类型 'rec' | 'cloudRec' | 'cloudRecord'
   */ _proto.addRecType = function addRecType(id) {
        // 控件销毁后 $container 已被置空
        if (!this.$container) return;
        var spanIcon = '';
        switch(id){
            case 'rec':
                var _this_locale;
                spanIcon = IconComponents.sdk({
                    title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_REC,
                    'data-type': 'rec'
                });
                break;
            case 'cloudRec':
                var _this_locale1;
                spanIcon = IconComponents.cloudRec({
                    title: (_this_locale1 = this.locale) == null ? void 0 : _this_locale1.BTN_CLOUDREC,
                    'data-type': 'cloudRec'
                });
                break;
            case 'cloudRecord':
                var _this_locale2;
                spanIcon = IconComponents.cloudRecord({
                    title: (_this_locale2 = this.locale) == null ? void 0 : _this_locale2.BTN_CLOUDRECORD,
                    'data-type': 'cloudRecord'
                });
                break;
        }
        if (spanIcon) {
            var innerHTML = this.$container.innerHTML;
            this.$container.innerHTML = innerHTML + spanIcon;
            this._activeIcon(this.recType);
        }
    };
    _proto._activeIcon = function _activeIcon(type) {
        // 控件销毁后 $container 已被置空
        if (!this.$container) return;
        var $list = this.$container.querySelectorAll("." + PREFIX_CLASS + "-icon");
        $list.forEach(function($item) {
            $item.classList.remove("" + PREFIX_CLASS + "-active");
        });
        switch(type){
            case 'rec':
                var _this_$container_querySelector;
                (_this_$container_querySelector = this.$container.querySelector("." + PREFIX_CLASS + "-icon-sdk")) == null ? void 0 : _this_$container_querySelector.classList.add("" + PREFIX_CLASS + "-active");
                break;
            case 'cloudRec':
                var _this_$container_querySelector1;
                (_this_$container_querySelector1 = this.$container.querySelector("." + PREFIX_CLASS + "-icon-cloud-rec")) == null ? void 0 : _this_$container_querySelector1.classList.add("" + PREFIX_CLASS + "-active");
                break;
            case 'cloudRecord':
                var _this_$container_querySelector2;
                (_this_$container_querySelector2 = this.$container.querySelector("." + PREFIX_CLASS + "-icon-cloud-record")) == null ? void 0 : _this_$container_querySelector2.classList.add("" + PREFIX_CLASS + "-active");
                break;
        }
    };
    _proto._onClickIcon = function _onClickIcon() {
        var _this = this;
        this._delegation = delegate(this.$container, "." + PREFIX_CLASS + "-icon", 'click', function(e) {
            var target = e.delegateTarget;
            if (!target.classList.contains("" + PREFIX_CLASS + "-disabled")) {
                var type = target.getAttribute('data-type');
                if (_this.recType !== type) {
                    _this.recType = type;
                    _this._activeIcon(type);
                    _this.emit(EVENTS.control.recTypeChange, type);
                    _this._options.onChange == null ? void 0 : _this._options.onChange.call(_this._options, type);
                }
            }
        });
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {};
    return Rec;
}(Control);
/** 回放类型切换组，本身就是三种回放之间的切换入口，直播下无意义 */ Rec.supportedPlayTypes = [
    'rec',
    'cloudRec',
    'cloudRecord'
];

var zh = {
    391001: '取流地址或端口非法',
    395000: '服务内部异常，请稍后重试',
    395400: '预览取流参数异常',
    395402: '设备当前时段无录像，请选择其他时间段',
    395403: '服务异常，请重试或联系客服',
    395404: '设备不在线，请优化网络后重启设备再试',
    395405: '设备侧网络问题，请检查优化网络后重启设备再试',
    395406: 'token过期，请重试',
    395407: '客户端的URL格式错误',
    395409: '预览开启隐私保护',
    395410: '服务异常，请重试或联系客服',
    395411: '无权查看当前设备',
    395412: '服务异常，请重试或联系客服',
    395413: '服务异常，请重试或联系客服',
    395415: '设备通道错误',
    395416: '当前观看路数达到设备最大限制，请重启设备或联系设备售后处理',
    395451: '设备不支持该码流类型，请检查设备通道支持情况或联系硬件售后',
    395452: '设备侧网络较差，请检查优化网络后重启设备再试',
    395454: '设备侧网络较差，请检查优化网络后重启设备再试',
    395455: '设备通道异常，请检查通道配置后重试',
    395456: '设备通道异常，请检查通道配置后重试',
    395457: '服务异常，请重试或联系客服',
    395458: '服务异常，请重试或联系客服',
    395459: '服务异常，请重试或联系客服',
    395460: '服务异常，请重试或联系客服',
    395492: '服务异常，请重试或联系客服',
    395500: '服务异常，请重试或联系客服',
    395501: '服务异常，请重试或联系客服',
    395503: '服务异常，请重试或联系客服',
    395504: '服务异常，请重试或联系客服',
    395505: '服务异常，请重试或联系客服',
    395506: '暂不支持该设备直接取流，请连接NVR后重试或联系客服',
    395507: '设备4G无限流量套餐仅支持萤石云视频APP使用，请联系APP客服更换套餐',
    395530: '服务异常，请重试或联系客服',
    395544: '视频源不存在，请检查设备配置',
    395545: '服务异常，请重试或联系客服',
    395546: '同时观看人数达到账号最大限制，请联系客服',
    395547: '同时观看人数达到账号最大限制，请联系客服',
    395556: '服务异常，请重试或联系客服',
    395557: '设备取流失败，请联系硬件售后',
    395558: '查找录像开始时间错误',
    395560: '服务异常，请重试或联系客服',
    395561: '服务异常，请重试或联系客服',
    395562: '服务异常，请重试或联系客服',
    395563: '服务异常，请重试或联系客服',
    395564: '服务异常，请重试或联系客服',
    395566: '服务异常，请重试或联系客服',
    395567: '服务异常，请重试或联系客服',
    395568: '服务异常，请重试或联系客服',
    395569: '服务异常，请重试或联系客服',
    395600: '服务异常，请重试或联系客服',
    395601: '服务异常，请重试或联系客服',
    395602: '服务异常，请重试或联系客服',
    395610: '服务异常，请重试或联系客服',
    395620: '服务异常，请重试或联系客服',
    395701: '服务异常，请重试或联系客服',
    395702: '服务异常，请重试或联系客服',
    395703: '服务异常，请重试或联系客服',
    396001: '服务异常，请重试或联系客服',
    396099: '服务异常，请重试或联系客服',
    396101: '服务异常，请重试或联系客服',
    396102: '服务异常，请重试或联系客服',
    396103: '服务异常，请重试或联系客服',
    396104: '服务异常，请重试或联系客服',
    396105: '设备异常，请重试或联系客服',
    396106: '设备通道异常，请检查通道配置后重试',
    396107: '设备异常，请重试或联系客服',
    396108: '服务异常，请重试或联系客服',
    396109: '服务异常，请重试或联系客服',
    396110: '设备异常，请重试或联系客服',
    396501: '设备异常，请重试或联系客服',
    396502: '设备异常，请重试或联系客服',
    396503: '设备异常，请重试或联系客服',
    396504: '设备异常，请重试或联系客服',
    396505: '设备异常，请重试或联系客服',
    396506: '设备异常，请重试或联系客服',
    396508: '设备异常，请重试或联系客服',
    396509: '设备异常，请重试或联系客服',
    396510: '设备异常，请重试或联系客服',
    396511: '设备异常，请重试或联系客服',
    396512: '设备异常，请重试或联系客服',
    396513: '设备异常，请重试或联系客服',
    396514: '设备异常，请重试或联系客服',
    396515: '设备异常，请重试或联系客服',
    396516: '设备异常，请重试或联系客服',
    396517: '设备异常，请重试或联系客服',
    396518: '设备异常，请重试或联系客服',
    396519: '设备网络异常，请检查优化网络后重启设备再试',
    396520: '设备网络异常，请检查优化网络后重启设备再试',
    396700: '服务异常，请重试或联系客服',
    396701: '回放结束',
    397001: '服务异常，请重试或联系客服',
    397002: '服务异常，请重试或联系客服',
    397003: '服务异常，请重试或联系客服',
    397004: '服务异常，请重试或联系客服',
    397005: '设备取流连接断开，请检查网络后重试',
    397006: '服务异常，请重试或联系客服',
    397007: '服务异常，请重试或联系客服',
    399000: '服务异常，请重试或联系客服',
    399001: '客户端网络超时',
    399002: '服务异常，请重试或联系客服',
    399016: 'token失效，请更新并重试',
    399048: '同时观看人数达到账号最大限制，请联系客服',
    399049: '免费版并发数达到上限，请升级企业版使用多并发能力',
    399030: '取流失败，请重试',
    3810001: '操作失败',
    3810002: '账号异常，操作失败',
    3810005: '账号异常，操作失败',
    3820002: '设备不存在，请检查设备连接情况',
    3820006: '操作失败，请检查设备网络情况',
    3820007: '操作失败，请检查设备网络情况',
    3820008: '操作过于频繁，稍后再试',
    3820014: '操作失败',
    3820032: '通道不存在请检查设备连接情况',
    3849999: '操作失败，请重试',
    3860000: '操作失败，设备不支持该操作',
    3860001: '操作失败，用户无权限',
    3860002: '设备已旋转到上限位',
    3860003: '设备已旋转到下限位',
    3860004: '设备已旋转到左限位',
    3860005: '设备已旋转到右限位',
    3860006: '操作失败，请重试',
    3860009: '设备正在操作中',
    3860020: '操作失败',
    BTN_RETRY: '重试',
    BTN_RELOAD: '重新加载',
    LOADING: '加载中，请稍等...',
    TIME_FORMAT_ERROR: '时间格式有误，请确认',
    USE_MULTITHREADING_WARING: '您当前浏览器可以开启谷歌实验室多线程特性，获取更好播放体验，避免浏览器卡顿及崩溃,详见',
    OPEN_INSTRUCTIONS: '开启说明',
    INIT_FINISHED: '初始化播放器完成',
    INIT_SUCCESS: '初始化播放器成功',
    GET_PLAYURL_FAILED: '获取播放地址失败',
    VIDEO_LOADING: '视频加载中',
    DISCONNECT: '连接断开，请重试',
    DEVICE_ENCRYPTED: '设备已加密',
    NO_RECORD: '未找到录像片段',
    PLAY_FAILED: '播放失败，请检查设备及客户端网络',
    PLAY_SUCCESS: '播放成功',
    STOP_SUCCESS: '停止成功',
    CHANGE_PLAYURL_SUCCESS: '切换播放地址成功',
    CHANGE_PLAYURL_FAILED: '切换播放地址失败',
    URL_NOT_EXIST: '播放地址不存在',
    GET_OSD_TIME: '获取OSD时间',
    GET_OSD_TIME_FAILED: '获取OSD时间失败',
    SET_POSTER: '设置播放器封面',
    RESIZE: '调整播放器尺寸',
    SPEED: '倍速',
    SPEED_RATE: '倍',
    SPEED_CANCEL: '取消',
    GET_SPEED: '获取当前播放速率',
    MAX_SPEED_LIMIT: '播放速度最大为4倍速度',
    MIN_SPEED_LIMIT: '播放速度最小为0.5倍速度',
    SPEED_SWITCH_ERROR: '切换播放速度失败',
    SPEED_SWITCH_NOT_SUPPORT: '切换倍速（{{rate}}）不支持',
    SEEK_CANNOT_CROSS_DAYS: 'seek时间不能跨日期',
    SEEK_TIME_FORMAT_ERROR: 'seek时间格式错误',
    PAUSE: '暂停',
    PAUSE_FAILED: '暂停失败',
    RESUME: '恢复播放',
    RESUME_FAILED: '恢复播放失败',
    CALL_END: '通话已结束',
    USER_DO_NOT_OWN_DEVICE: 'loadingSetTextWithBtn',
    NO_CLOUD_RECORD: '该设备在当天没有云录制的录像',
    CHANGE_VIDEO_LEVEL: '切换清晰度',
    CHANGE_VIDEO_LEVEL_FAIL: '切换清晰度失败',
    GET_VIDEO_LEVEL_LIST: '获取设备支持的清晰度列表',
    PLEASE_INPUT_RIGHT_VIDEO_LEVEL: '请输入正确的清度',
    VIDEO_LEVEL_NOT_SUPPORT: '当前设备不支持该清晰度',
    VIDEO_LEVEL_AUTO: '自动',
    VIDEO_LEVEL_FLUENT: '流畅',
    VIDEO_LEVEL_STANDARD: '标清',
    VIDEO_LEVEL_HEIGH: '高清',
    VIDEO_LEVEL_SUPER: '超清',
    VIDEO_LEVEL_EXTREME: '极清',
    VIDEO_LEVEL_3K: '3K',
    VIDEO_LEVEL_4k: '4K',
    RESET_THEME: '重置主题',
    BTN_PLAY: '播放',
    BTN_PAUSE: '结束播放',
    BTN_VOLUME: '声音',
    BTN_MUTED: '静音',
    BTN_RECORDVIDEO: '录屏',
    BTN_CAPTURE: '截图',
    BTN_TALK: '对讲',
    BTN_BROADCAST: '语音广播',
    BTN_AICHAT: 'AI对话',
    BTN_LIVE: '直播',
    BTN_REC_DROPDOWN: '回放',
    BTN_ALARM_MESSAGE: '消息',
    REC_DROPDOWN_CLOUD_REC: '云存储',
    REC_DROPDOWN_CLOUD_RECORD: '云录制',
    REC_DROPDOWN_LOCAL_REC: '本地回放',
    BTN_ZOOM: '电子放大',
    BTN_3D_ZOOM: '3D定位',
    BTN_PTZ: '云台控制',
    BTN_GLOBAL_FULLSCREEN: '全局全屏',
    BTN_EXIT_GLOBAL_FULLSCREEN: '退出全局全屏',
    BTN_FULLSCREEN: '全屏',
    BTN_EXIT_FULLSCREEN: '退出全屏',
    BTN_HD: '画面清晰度',
    BTN_SPEED: '回放倍速',
    BTN_STREAM_TYPE: '码流切换',
    STREAM_TYPE_MAIN: '主码流',
    STREAM_TYPE_SUB: '子码流',
    STREAM_SWITCH_ERROR: '切换码流失败',
    STREAM_SWITCH_NOT_SUPPORT: '切换码流（{{streamType}}）不支持',
    BTN_CLOUDREC: '云存储回放',
    BTN_CLOUDRECORD: '云录制',
    BTN_REC: '本地存储',
    BTN_CALENDAR: '日历',
    BTN_TIME: '时间',
    BTN_MORE: '更多',
    DEVICE_NAME: '设备名称',
    DEVICE_ID: '设备序列号',
    CAPTURE_SUCCESS: '截图成功',
    CAPTURE_FAILED: '截图失败',
    START_RECORD_SUCCESS: '开始录制成功',
    START_RECORD_FAILED: '开始录制失败',
    STOP_RECORD_SUCCESS: '停止录制成功',
    STOP_RECORD_FAILED: '停止录制失败',
    RECORD_TIPS: '今日录像',
    RECORDS: '个录像',
    OPEN_SOUND: '开启声音',
    CLOSE_SOUND: '关闭声音',
    SOUND_OPENED: '当前已经有画面正在播放声音',
    ZOOM: '电子放大',
    START_ZOOM: '开启电子放大',
    CLOSE_ZOOM: '关闭电子放大',
    ZOOM_ADD: '+',
    ZOOM_SUB: '-',
    ZOOM_ADD_MAX: '已经放大到最大倍数{{zoom}}X',
    ZOOM_SUB_MIN: '已经缩小到最小倍数{{zoom}}X',
    ZOOM_LIMIT_MAX: '超出最大倍率{{zoom}}X',
    ZOOM_LIMIT_MIN: '超出最小倍率{{zoom}}X',
    ZOOM_NOT_ENABLED: '放大未开启',
    '3D_ZOOM': '3D定位',
    '3D_ZOOM_DISABLE': '未启用3D定位功能',
    '3D_ZOOM_FAILED': '3D定位失败，请重试',
    START_3D_ZOOM: '开启3D定位',
    CLOSE_3D_ZOOM: '关闭3D定位',
    DEVICE_NOT_SUPPORT_3D_ZOOM: '当前设备不支持3D定位功能',
    '3D_ZOOM_ACTIVED': '3D定位已处于开启状态',
    '3D_ZOOM_NOT_ACTIVED': '未启用3D定位功能',
    '3D_ZOOM_CLOSED': '3D定位已处于关闭状态',
    CHANGE_ZOOM_TYPE: '改变缩放模式',
    FULLSCREEN: '全局全屏',
    FULLSCREEN_EXIT: '退出全局全屏',
    GET_WEB_FULLSCREEN_STATUS: '获取浏览器网页全屏状态',
    WEB_FULLSCREEN: '开启网页全屏',
    WEB_FULLSCREEN_EXIT: '退出网页全屏',
    DESTROY: '销毁',
    GET_CAPACITY_SUCCESS: '设备能力集查询成功',
    GET_CAPACITY_FAILED: '设备能力集查询失败',
    GET_DEVICE_INFO_SUCCESS: '设备信息查询成功',
    GET_DEVICE_INFO_FAILED: '设备信息查询失败',
    GET_DEVICE_SUPPORT_QUALITY_SUCCESS: '清晰度列表查询成功',
    GET_DEVICE_SUPPORT_QUALITY_FAILED: '清晰度列表查询失败',
    GET_EZOPEN_URL_SUCCESS: '获取取流地址成功',
    GET_EZOPEN_URL_FAILED: '获取取流地址失败',
    QUERY_VOICE_LIST_SUCCESS: '语音列表查询成功',
    QUERY_VOICE_LIST_FAILED: '语音列表查询失败',
    SEND_VOICE_SUCCESS: '语音下发成功',
    SEND_VOICE_FAILED: '语音下发失败',
    PTZ_MIRROR_SUCCESS: '镜像翻转成功',
    PTZ_MIRROR_FAILED: '镜像翻转失败',
    GET_RECORD_MONTH_SUCCESS: '录像日历查询成功',
    GET_RECORD_MONTH_FAILED: '录像日历查询失败',
    GET_APP_KEY_SUCCESS: '获取 appKey 成功',
    GET_APP_KEY_FAILED: '获取 appKey 失败',
    GET_DEVICE_LIST_SUCCESS: '设备通道信息查询成功',
    GET_DEVICE_LIST_FAILED: '设备通道信息查询失败',
    SET_VIDEO_LEVEL_SUCCESS: '清晰度设置成功',
    SET_VIDEO_LEVEL_FAILED: '清晰度设置失败',
    GET_CLOUD_INFO_SUCCESS: '云存储信息查询成功',
    GET_CLOUD_INFO_FAILED: '云存储信息查询失败',
    GET_CLOUD_UPLOAD_URL_SUCCESS: '获取上传地址成功',
    GET_CLOUD_UPLOAD_URL_FAILED: '获取上传地址失败',
    GET_STREAM_ADDRESS_LIST_SUCCESS: '备用地址查询成功',
    GET_STREAM_ADDRESS_LIST_FAILED: '备用地址查询失败',
    GET_REC_TIMES_SUCCESS: '回放片段查询成功',
    GET_REC_TIMES_FAILED: '回放片段查询失败',
    GET_ALARM_LIST_SUCCESS: '告警消息查询成功',
    GET_ALARM_LIST_FAILED: '告警消息查询失败',
    CAPTURE_SAVE_SUCCESS: '云抓拍成功',
    CAPTURE_SAVE_FAILED: '云抓拍失败',
    CREATE_CAPTURE_TASK_SUCCESS: '抓图任务创建成功',
    CREATE_CAPTURE_TASK_FAILED: '抓图任务创建失败',
    GET_SPACE_LIST_SUCCESS: '存储空间查询成功',
    GET_SPACE_LIST_FAILED: '存储空间查询失败',
    GET_ADDRESS_SUCCESS: '获取播放地址成功',
    GET_ADDRESS_FAILED: '获取播放地址失败',
    GET_CDN_ADDRESS_SUCCESS: '获取 CDN 播放地址成功',
    GET_CDN_ADDRESS_FAILED: '获取 CDN 播放地址失败',
    GET_STREAM_INTERRUPT_INFO_SUCCESS: '断流信息查询成功',
    GET_STREAM_INTERRUPT_INFO_FAILED: '断流信息查询失败',
    GET_PTZ_STATUS: '获取当前云台状态',
    GET_PTZ_STATUS_FAILED: '未加载Theme模块，无法获取云台状态',
    MOBILE_HIDE_PTZ: '移动端，非全屏状态不展示云台',
    OPTION_PTZ_FAILED: '未加载Theme模块，无法操作云台',
    MOBILE_PTZ_TIPS: '请通过操控云台来调整摄像机视角',
    PTZ_FAST: '快',
    PTZ_MID: '中',
    PTZ_SLOW: '慢',
    PTZ_SPEED: '调整云台转动速度',
    DEVICE_ZOOM: '控制设备放大/缩小画面',
    DEVICE_FOCUS: '调整设备焦距',
    NOT_SUPPORT_DEVICE_ZOOM: '当前设备不支持物理缩放',
    NOT_SUPPORT_FOCUS: '当前设备不支持变焦',
    MIRROR: '镜像翻转',
    MIRROR_TYPE_ERROR: '翻转参数类型错误',
    CHANGE_FEC_TYPE: '切换鱼眼矫正类型',
    DEVICE_NOT_SUPPORT: '设备不支持鱼眼模式',
    TYPE_NOT_SUPPORT: '鱼眼矫正类型暂时不支持',
    FEC_SUPPORT_VERSION: '当前只有V3软解支持鱼眼矫正',
    NO_CANVAS_ID: '鱼眼矫正类型需要分屏，但是没有传正确的分屏的canvas id',
    SET_FEC_PARAMS: '设置3D矫正视角参数',
    GET_FEC_PARAMS: '获取3D矫正视角参数',
    SET_FEC_PARAMS_FAILED: '该矫正类型不能设置3D矫正视角参数',
    GET_FEC_PARAMS_FAILED: '该矫正类型不能获取3D矫正视角参数',
    GET_FEC_PARAMS_SUPPORT_VERSION: '当前只有V3软解支持鱼眼矫正获取3D矫正视角参数',
    SET_WATERMARK: '设置水印',
    FETCH_THEME_FAILED: '获取主题模板失败',
    cancel: '取消',
    ok: '确定',
    close: '关闭',
    BTN_REC_LIST_TITLE: '录像片段',
    UNKNOWN_ISSUE: '未知问题 【{{scope}}】',
    // play: 'Play',
    // pause: 'Pause',
    // fullscreen: 'Fullscreen',
    // exitFullscreen: 'ExitFullscreen',
    // globalFullscreen: 'GlobalFullscreen',
    // exitGlobalFullscreen: 'ExitGlobalFullscreen',
    // volume: 'Volume',
    // muted: 'Muted',
    // loading: 'Loading...',
    // sdkRec: 'SDK',
    // cloudRec: 'Cloud',
    // cloudRecord: 'CloudRecord',
    // definition: 'Definition',
    // capturePicture: 'Screenshot',
    // talk: 'Talk',
    // ptz: 'Ptz',
    // record: 'Record',
    // zoom: 'Zoom',
    // speed: 'Speed',
    // // error
    // fetchError: 'Stream retrieval failed, please check the network',
    // controlNotSupport: 'Control {{name}} not supported',
    //
    //   play: '播放',
    // pause: '暂停',
    // fullscreen: '全屏',
    // exitFullscreen: '退出全屏',
    // globalFullscreen: '全局全屏',
    // exitGlobalFullscreen: '退出全局全屏',
    // volume: '音量',
    // muted: '静音',
    // loading: '加载中，请稍等...',
    // sdkRec: 'SDK存储',
    // cloudRec: '云存储',
    // cloudRecord: '云录像',
    // definition: '清晰度',
    // capturePicture: '截图',
    // talk: '对讲',
    // ptz: '云台',
    // record: '录像',
    // zoom: '放大',
    // speed: '倍速',
    // // error
    // fetchError: '取流失败,请检查网络',
    // cancel: '取消',
    // ok: '确定',
    // close: '关闭',
    // controlNotSupport: '控件{{name}}不支持',
    // 清晰度
    // 从 ezuikit_js/player/src/ezopen/locales 同步
    391004: '连接到流媒体服务失败',
    SEEK_NOT_SUPPORT: '当前设备不支持seek',
    BTN_SOUND: '声音',
    BTN_EXPEND: '全局全屏',
    BTN_WEBEXPEND: '网页全屏',
    SOUND_DISABLED_WHEN_TALKING: '对讲进行中，不能开启视频声音'
};

// 不要出现多层的的数据, 数据铺平
var en = {
    391001: 'Illegal streaming address or port',
    395000: 'Internal service exception, please try again later',
    395400: 'Preview streaming parameter exception',
    395402: 'Device has no recording in the current time period, please select another time period',
    395403: 'Service exception, please try again or contact customer service',
    395404: 'The device is not online, Please optimize the network and restart the device to try again',
    395405: 'Device side network is poor, please check and optimize the network and restart the device to try again',
    395406: 'Token expired, please try again',
    395407: 'Client URL format error',
    395409: 'Service exception, please try again or contact customer service',
    395410: 'Service exception, please try again or contact customer service',
    395411: 'No permission to view the current device',
    395412: 'Service exception, please try again or contact customer service',
    395413: 'Service exception, please try again or contact customer service',
    395415: 'Device channel error',
    395416: 'The current number of viewing channels has reached the maximum limit of the device. Please restart the device or contact the device after-sales service',
    395451: 'The device does not support this bitstream type. Please check the device channel support or contact the hardware after-sales service',
    395452: 'The network on the device side is poor. Please check and optimize the network and restart the device to try again',
    395454: 'The network on the device side is poor. Please check and optimize the network and restart the device to try again',
    395455: 'The device channel is abnormal. Please check the channel configuration and try again',
    395456: 'The device channel is abnormal. Please check the channel configuration and try again',
    395457: 'Service exception, please try again or contact customer service',
    395458: 'Service exception, please try again or contact customer service',
    395459: 'Service exception, please try again or contact customer service',
    395460: 'Service exception, please try again or contact customer service',
    395492: 'Service exception, please try again or contact customer service',
    395500: 'Service exception, please try again or contact customer service',
    395501: 'Service exception, please try again or contact customer service',
    395503: 'Service exception, please try again or contact customer service',
    395504: 'Service exception, please try again or contact customer service',
    395505: 'Service exception, please try again or contact customer service',
    395506: 'Direct streaming of this device is not supported at present, please try again or contact customer service after connecting to NVR',
    395507: 'Device 4G unlimited traffic package only supports EZVIZ Cloud Video APP, please contact APP customer service to change the package',
    395530: 'Service exception, please try again or contact customer service',
    395544: 'Video source does not exist, please check device configuration',
    395545: 'Service exception, please try again or contact customer service',
    395546: 'The number of simultaneous viewers has reached the maximum limit of the account, please contact customer service',
    395547: 'The number of simultaneous viewers has reached the maximum limit of the account, please contact customer service',
    395556: 'Service exception, please try again or contact customer service',
    395557: 'Device streaming failed, please contact hardware after-sales',
    395558: 'Error in finding the start time of recording',
    395560: 'Service exception, please try again or contact customer service',
    395561: 'Service exception, please try again or contact customer service',
    395562: 'Service exception, please try again or contact customer service',
    395563: 'Service exception, please try again or contact customer service',
    395564: 'Service exception, please try again or contact customer service',
    395566: 'Service exception, please try again or contact customer service',
    395567: 'Service exception, please try again or contact customer service',
    395568: 'Service exception, please try again or contact customer service',
    395569: 'Service exception, please try again or contact customer service',
    395600: 'Service exception, please try again or contact customer service',
    395601: 'Service exception, please try again or contact customer service',
    395602: 'Service exception, please try again or contact customer service',
    395610: 'Service exception, please try again or contact customer service',
    395620: 'Service exception, please try again or contact customer service',
    395701: 'Service exception, please try again or contact customer service',
    395702: 'Service exception, please try again or contact customer service',
    395703: 'Service exception, please try again or contact customer service',
    396001: 'Service exception, please try again or contact customer service',
    396099: 'Service exception, please try again or contact customer service',
    396101: 'Service exception, please try again or contact customer service',
    396102: 'Service exception, please try again or contact customer service',
    396103: 'Service exception, please try again or contact customer service',
    396104: 'Service exception, please try again or contact customer service',
    396105: 'Device abnormality, please try again or contact customer service',
    396106: 'Device channel abnormality, please check the channel configuration and try again',
    396107: 'Device abnormality, please try again or contact customer service',
    396108: 'Service exception, please try again or contact customer service',
    396109: 'Service exception, please try again or contact customer service',
    396110: 'Device abnormality, please try again or contact customer service',
    396501: 'Device abnormality, please try again or contact customer service',
    396502: 'Device abnormality, please try again or contact customer service',
    396503: 'Device abnormality, please try again or contact customer service',
    396504: 'Device abnormality, please try again or contact customer service',
    396505: 'Device abnormality, please try again or contact customer service',
    396506: 'Device abnormality, please try again or contact customer service',
    396508: 'Device abnormality, please try again or contact customer service',
    396509: 'Device abnormality, please try again or contact customer service',
    396510: 'Device abnormality, please try again or contact customer service',
    396511: 'Device abnormality, please try again or contact customer service',
    396512: 'Device abnormality, please try again or contact customer service',
    396513: 'Device abnormality, please try again or contact customer service',
    396514: 'Device abnormality, please try again or contact customer service',
    396515: 'Device abnormality, please try again or contact customer service',
    396516: 'Device abnormality, please try again or contact customer service',
    396517: 'Device abnormality, please try again or contact customer service',
    396518: 'Device abnormality, please try again or contact customer service',
    396519: 'Device network abnormality, please check and optimize the network and restart the device to try again',
    396520: 'Device network abnormality, please check and optimize the network and restart the device to try again',
    396700: 'Service exception, please try again or contact customer service',
    396701: 'Playback ends',
    397001: 'Service exception, please try again or contact customer service',
    397002: 'Service exception, please try again or contact customer service',
    397003: 'Service exception, please try again or contact customer service',
    397004: 'Service exception, please try again or contact customer service',
    397005: 'Device streaming connection is disconnected, please check the network and try again',
    397006: 'Service exception, please try again or contact customer service',
    397007: 'Service exception, please try again or contact customer service',
    399000: 'Service exception, please try again or contact customer service',
    399001: 'Client network timeout',
    399002: 'Service exception, please try again or contact customer service',
    399016: 'Token invalid, please update and retry',
    399048: 'The number of simultaneous viewers has reached the maximum account limit, please contact customer service',
    399049: 'The number of simultaneous viewers has reached the maximum account limit, please contact customer service',
    399030: 'Stream retrieval failed, please try again',
    3810001: 'Operation failed',
    3810002: 'Account exception, operation failed',
    3810005: 'Account exception, operation failed',
    3820002: 'Device does not exist, please check the device connection status',
    3820006: 'Operation failed, please check the network condition of the device',
    3820007: 'Operation failed, please check the network condition of the device',
    3820008: 'The operation is too frequent, please try again later',
    3820014: 'Operation failed',
    3820032: 'The channel does not exist. Please check the device connection status',
    3849999: 'Operation failed, please try again',
    3860000: 'Operation failed, the device does not support this operation',
    3860001: 'Operation failed, user does not have permission',
    3860002: 'The device has been rotated to the upper limit position',
    3860003: 'The device has been rotated to the lower limit position',
    3860004: 'The device has rotated to the left limit position',
    3860005: 'The device has been rotated to the right limit position',
    3860006: 'Operation failed, please try again',
    3860009: 'The device is currently in operation',
    3860020: 'Operation failed',
    BTN_RETRY: 'Retry',
    BTN_RELOAD: 'Reload',
    LOADING: 'loading...',
    TIME_FORMAT_ERROR: 'The time format is wrong, please confirm',
    USE_MULTITHREADING_WARING: 'Your current browser can enable the multi-threaded feature of Google Labs to get a better playback experience and avoid browser freezes and crashes. For details, see:',
    OPEN_INSTRUCTIONS: 'Enablement instructions',
    INIT_FINISHED: 'Initialize the player completed',
    INIT_SUCCESS: 'Initialize the player successfully',
    GET_PLAYURL_FAILED: 'Failed to obtain the playback address',
    VIDEO_LOADING: 'Video loading',
    DISCONNECT: 'Connection disconnected, please try again',
    DEVICE_ENCRYPTED: 'Device encrypted',
    NO_RECORD: 'No video clips found',
    PLAY_FAILED: 'Play failed, please check the device and client network',
    PLAY_SUCCESS: 'Play successfully',
    STOP_SUCCESS: 'Stop successfully',
    CHANGE_PLAYURL_SUCCESS: 'Switch the playback address successfully',
    CHANGE_PLAYURL_FAILED: 'Switch the playback address failed',
    URL_NOT_EXIST: 'The playback address does not exist',
    GET_OSD_TIME: 'Get OSD time',
    GET_OSD_TIME_FAILED: 'Failed to get OSD time',
    SET_POSTER: 'Set the player cover',
    RESIZE: 'Adjust the player size',
    SPEED: 'speeds',
    SPEED_RATE: 'X',
    SPEED_CANCEL: 'Cancel',
    GET_SPEED: 'Get the current playback rate',
    MAX_SPEED_LIMIT: 'The maximum playback speed is 4 times the speed',
    MIN_SPEED_LIMIT: 'The minimum playback speed is 0.5 times the speed',
    SPEED_SWITCH_ERROR: 'Failed to switch playback speed',
    SPEED_SWITCH_NOT_SUPPORT: 'Switching speed({{rate}}) is not supported',
    SEEK_CANNOT_CROSS_DAYS: 'The seek time cannot cross dates',
    SEEK_TIME_FORMAT_ERROR: 'The seek time format is wrong',
    PAUSE: 'Pause',
    PAUSE_FAILED: 'Pause failed',
    RESUME: 'Resume playback',
    RESUME_FAILED: 'Resume playback failed',
    CALL_END: 'Call ended',
    USER_DO_NOT_OWN_DEVICE: 'loadingSetTextWithBtn',
    NO_CLOUD_RECORD: 'The device has no cloud recorded video on that day',
    CHANGE_VIDEO_LEVEL: 'Switch definition',
    CHANGE_VIDEO_LEVEL_FAIL: 'Switch definition failed',
    GET_VIDEO_LEVEL_LIST: 'Get the definition list supported by the device',
    PLEASE_INPUT_RIGHT_VIDEO_LEVEL: 'Please enter the correct definition',
    VIDEO_LEVEL_NOT_SUPPORT: 'The current device does not support this definition',
    VIDEO_LEVEL_AUTO: 'Auto',
    VIDEO_LEVEL_FLUENT: 'Fluent',
    VIDEO_LEVEL_STANDARD: 'Standard',
    VIDEO_LEVEL_HEIGH: 'heigh',
    VIDEO_LEVEL_SUPER: 'Super',
    VIDEO_LEVEL_EXTREME: 'Extreme',
    VIDEO_LEVEL_3K: '3K',
    VIDEO_LEVEL_4k: '4K',
    RESET_THEME: 'Reset theme',
    BTN_PLAY: 'Play',
    BTN_PAUSE: 'Pause',
    BTN_VOLUME: 'Volume',
    BTN_MUTED: 'Muted',
    BTN_RECORDVIDEO: 'Screen recording',
    BTN_CAPTURE: 'Screenshot',
    BTN_TALK: 'Intercom',
    BTN_BROADCAST: 'Voice broadcast',
    BTN_AICHAT: 'AI Chat',
    BTN_LIVE: 'Live',
    BTN_REC_DROPDOWN: 'Playback',
    BTN_ALARM_MESSAGE: 'Messages',
    REC_DROPDOWN_CLOUD_REC: 'Cloud Storage',
    REC_DROPDOWN_CLOUD_RECORD: 'Cloud Recording',
    REC_DROPDOWN_LOCAL_REC: 'Local Playback',
    BTN_ZOOM: 'Electronic zoom',
    BTN_3D_ZOOM: '3D positioning',
    BTN_PTZ: 'PTZ control',
    BTN_GLOBAL_FULLSCREEN: 'Global fullscreen',
    BTN_EXIT_GLOBAL_FULLSCREEN: 'Exit global fullscreen',
    BTN_FULLSCREEN: 'Fullscreen',
    BTN_EXIT_FULLSCREEN: 'Exit fullscreen',
    BTN_EXPEND: 'Global full screen',
    BTN_WEBEXPEND: 'Web page full screen',
    BTN_HD: 'Image definition',
    BTN_SPEED: 'Playback speed',
    BTN_STREAM_TYPE: 'Stream type',
    STREAM_TYPE_MAIN: 'Main stream',
    STREAM_TYPE_SUB: 'Sub-stream',
    STREAM_SWITCH_ERROR: 'Failed to switch stream type',
    STREAM_SWITCH_NOT_SUPPORT: 'Switching stream type ({{streamType}}) is not supported',
    BTN_CLOUDREC: 'Cloud storage playback',
    BTN_CLOUDRECORD: 'Cloud recording',
    BTN_REC: 'Local storage',
    BTN_CALENDAR: 'Calendar',
    BTN_TIME: 'Time',
    BTN_MORE: 'More',
    DEVICE_NAME: 'Device name',
    DEVICE_ID: 'Device serial number',
    CAPTURE_SUCCESS: 'Screenshot successful',
    CAPTURE_FAILED: 'Screenshot failed',
    START_RECORD_SUCCESS: 'Start recording successful',
    START_RECORD_FAILED: 'Screenshot failed',
    STOP_RECORD_SUCCESS: 'Stop recording successful',
    STOP_RECORD_FAILED: 'Stop recording failed',
    RECORD_TIPS: "Today's recording",
    RECORDS: ' in total',
    OPEN_SOUND: 'Turn on sound',
    CLOSE_SOUND: 'Turn off sound',
    SOUND_OPENED: 'There is already a picture playing sound at the moment',
    ZOOM: 'Electronic zoom',
    START_ZOOM: 'Turn on electronic zoom',
    CLOSE_ZOOM: 'Turn off electronic zoom',
    ZOOM_ADD: '+',
    ZOOM_SUB: '-',
    ZOOM_ADD_MAX: 'It has been enlarged to a maximum magnification of {{zoom}}X',
    ZOOM_SUB_MIN: 'It has been reduced to the minimum multiple of {{zoom}}X',
    ZOOM_LIMIT_MAX: 'Exceeding maximum magnification of {{zoom}}X',
    ZOOM_LIMIT_MIN: 'Exceeding the minimum magnification of {{zoom}}X',
    ZOOM_NOT_ENABLED: 'Zoom not enabled',
    '3D_ZOOM': '3D positioning',
    '3D_ZOOM_DISABLE': '3D positioning function not enabled',
    '3D_ZOOM_FAILED': '3D positioning failed, please try again',
    START_3D_ZOOM: 'Turn on 3D positioning',
    CLOSE_3D_ZOOM: 'Turn off 3D positioning',
    DEVICE_NOT_SUPPORT_3D_ZOOM: 'Current device does not support 3D positioning function',
    '3D_ZOOM_ACTIVED': '3D positioning is already enabled',
    '3D_ZOOM_NOT_ACTIVED': '3D positioning function is not enabled',
    '3D_ZOOM_CLOSED': '3D positioning is already disabled',
    CHANGE_ZOOM_TYPE: 'Change zoom mode',
    FULLSCREEN: 'Global full screen',
    FULLSCREEN_EXIT: 'Exit global full screen',
    GET_WEB_FULLSCREEN_STATUS: 'Get browser web page full screen status',
    WEB_FULLSCREEN: 'Turn on web page full screen',
    WEB_FULLSCREEN_EXIT: 'Exit full screen webpage',
    DESTROY: 'Destroy',
    GET_CAPACITY_SUCCESS: 'Device capabilities loaded',
    GET_CAPACITY_FAILED: 'Failed to load device capabilities',
    GET_DEVICE_INFO_SUCCESS: 'Device info loaded',
    GET_DEVICE_INFO_FAILED: 'Failed to load device info',
    GET_DEVICE_SUPPORT_QUALITY_SUCCESS: 'Quality list loaded',
    GET_DEVICE_SUPPORT_QUALITY_FAILED: 'Failed to load quality list',
    GET_EZOPEN_URL_SUCCESS: 'Stream address obtained',
    GET_EZOPEN_URL_FAILED: 'Failed to get stream address',
    QUERY_VOICE_LIST_SUCCESS: 'Voice list loaded',
    QUERY_VOICE_LIST_FAILED: 'Failed to load voice list',
    SEND_VOICE_SUCCESS: 'Voice sent',
    SEND_VOICE_FAILED: 'Failed to send voice',
    PTZ_MIRROR_SUCCESS: 'Image flipped',
    PTZ_MIRROR_FAILED: 'Failed to flip image',
    GET_RECORD_MONTH_SUCCESS: 'Recording calendar loaded',
    GET_RECORD_MONTH_FAILED: 'Failed to load recording calendar',
    GET_APP_KEY_SUCCESS: 'appKey obtained',
    GET_APP_KEY_FAILED: 'Failed to get appKey',
    GET_DEVICE_LIST_SUCCESS: 'Device channels loaded',
    GET_DEVICE_LIST_FAILED: 'Failed to load device channels',
    SET_VIDEO_LEVEL_SUCCESS: 'Video quality set',
    SET_VIDEO_LEVEL_FAILED: 'Failed to set video quality',
    GET_CLOUD_INFO_SUCCESS: 'Cloud storage info loaded',
    GET_CLOUD_INFO_FAILED: 'Failed to load cloud storage info',
    GET_CLOUD_UPLOAD_URL_SUCCESS: 'Upload URL obtained',
    GET_CLOUD_UPLOAD_URL_FAILED: 'Failed to get upload URL',
    GET_STREAM_ADDRESS_LIST_SUCCESS: 'Backup addresses loaded',
    GET_STREAM_ADDRESS_LIST_FAILED: 'Failed to load backup addresses',
    GET_REC_TIMES_SUCCESS: 'Recording segments loaded',
    GET_REC_TIMES_FAILED: 'Failed to load recording segments',
    GET_ALARM_LIST_SUCCESS: 'Alarm messages loaded',
    GET_ALARM_LIST_FAILED: 'Failed to load alarm messages',
    CAPTURE_SAVE_SUCCESS: 'Cloud capture succeeded',
    CAPTURE_SAVE_FAILED: 'Cloud capture failed',
    CREATE_CAPTURE_TASK_SUCCESS: 'Capture task created',
    CREATE_CAPTURE_TASK_FAILED: 'Failed to create capture task',
    GET_SPACE_LIST_SUCCESS: 'Storage spaces loaded',
    GET_SPACE_LIST_FAILED: 'Failed to load storage spaces',
    GET_ADDRESS_SUCCESS: 'Play address obtained',
    GET_ADDRESS_FAILED: 'Failed to get play address',
    GET_CDN_ADDRESS_SUCCESS: 'CDN play address obtained',
    GET_CDN_ADDRESS_FAILED: 'Failed to get CDN play address',
    GET_STREAM_INTERRUPT_INFO_SUCCESS: 'Stream interruption info loaded',
    GET_STREAM_INTERRUPT_INFO_FAILED: 'Failed to load stream interruption info',
    GET_PTZ_STATUS: 'Get current PTZ status',
    GET_PTZ_STATUS_FAILED: 'Theme module is not loaded, PTZ status cannot be obtained',
    MOBILE_HIDE_PTZ: 'Mobile terminal, PTZ is not displayed in non-full screen state',
    OPTION_PTZ_FAILED: 'Theme module is not loaded, PTZ cannot be operated',
    MOBILE_PTZ_TIPS: 'Adjust camera angle by manipulating gimbal',
    PTZ_FAST: 'F',
    PTZ_MID: 'M',
    PTZ_SLOW: 'S',
    PTZ_SPEED: 'Adjust the PTZ rotation speed',
    DEVICE_ZOOM: 'Control the device to zoom in/out of the screen',
    DEVICE_FOCUS: "Adjusting the device's focal length",
    NOT_SUPPORT_DEVICE_ZOOM: 'Device does not support physical zoom',
    NOT_SUPPORT_FOCUS: 'Device does not support adjusting the focal length',
    MIRROR: 'Mirror flip',
    MIRROR_TYPE_ERROR: 'Flip parameter type error',
    CHANGE_FEC_TYPE: 'Switch fisheye correction type',
    DEVICE_NOT_SUPPORT: 'Device does not support fisheye mode',
    TYPE_NOT_SUPPORT: 'Fisheye correction type is not supported temporarily',
    FEC_SUPPORT_VERSION: 'Currently only V3 software solution supports fisheye correction',
    NO_CANVAS_ID: 'Fisheye correction type requires split screen, but the correct split screen canvas id is not passed',
    SET_FEC_PARAMS: 'Set 3D correction perspective parameters',
    GET_FEC_PARAMS: 'Get 3D correction perspective parameters',
    SET_FEC_PARAMS_FAILED: 'This correction type cannot set 3D correction perspective parameters',
    GET_FEC_PARAMS_FAILED: 'This correction type cannot get 3D correction perspective parameters',
    GET_FEC_PARAMS_SUPPORT_VERSION: 'Currently only V3 software solution supports fisheye correction Get 3D correction perspective parameters',
    SET_WATERMARK: 'Set watermark',
    FETCH_THEME_FAILED: 'Failed to fetch theme template',
    cancel: 'Cancel',
    ok: 'Ok',
    close: 'Close',
    BTN_REC_LIST_TITLE: 'Records',
    UNKNOWN_ISSUE: 'Unknown issue [{{scope}}]',
    // 从 ezuikit_js/player/src/ezopen/locales 同步
    391004: 'Failed to connect to streaming service',
    SEEK_NOT_SUPPORT: 'The current device does not support seek',
    BTN_SOUND: 'Sound',
    SOUND_DISABLED_WHEN_TALKING: 'Cannot turn on video sound while talking'
};

/**
 * flv 预览
 */ var LiveTemplate = {
    autoFocus: 3,
    // poster:
    //   "https://img2.baidu.com/it/u=3209353042,356122753&fm=253&fmt=auto&app=138&f=JPEG?w=889&h=500",
    footer: {
        btnList: [
            {
                iconId: 'play',
                part: 'left'
            },
            {
                iconId: 'capturePicture',
                part: 'left'
            },
            {
                iconId: 'volume',
                part: 'left'
            },
            {
                // flv 录制 2.1.0 新增
                iconId: 'record',
                part: 'left'
            },
            {
                // flv 录制 2.1.2 新增
                iconId: 'zoom',
                part: 'left'
            },
            {
                iconId: 'definition',
                part: 'right'
            },
            {
                iconId: 'fullscreen',
                part: 'right'
            },
            {
                iconId: 'globalFullscreen',
                part: 'right'
            }
        ]
    }
};

/**
 * flv 预览
 */ var RecTemplate = {
    autoFocus: 3,
    // poster:
    //   "https://img2.baidu.com/it/u=3209353042,356122753&fm=253&fmt=auto&app=138&f=JPEG?w=889&h=500",
    footer: {
        btnList: [
            {
                iconId: 'play',
                part: 'left'
            },
            {
                iconId: 'capturePicture',
                part: 'left'
            },
            {
                iconId: 'volume',
                part: 'left'
            },
            {
                iconId: 'recordvideo',
                part: 'left'
            },
            {
                iconId: 'zoom',
                part: 'left'
            },
            {
                // 需要设备能力集支持
                iconId: 'streamType',
                part: 'right'
            },
            {
                // 暂时仅支持 萤石设备支持（）
                iconId: 'speed',
                part: 'right'
            },
            {
                iconId: 'fullscreen',
                part: 'right'
            },
            {
                iconId: 'globalFullscreen',
                part: 'right'
            }
        ]
    }
};

/**
 * flv 预览
 */ var hlsLiveTemplate = {
    autoFocus: 3,
    // poster:
    //   "https://img2.baidu.com/it/u=3209353042,356122753&fm=253&fmt=auto&app=138&f=JPEG?w=889&h=500",
    footer: {
        btnList: [
            {
                iconId: 'play',
                part: 'left'
            },
            {
                iconId: 'capturePicture',
                part: 'left'
            },
            {
                iconId: 'volume',
                part: 'left'
            },
            {
                iconId: 'recordvideo',
                part: 'left'
            },
            {
                iconId: 'zoom',
                part: 'left'
            },
            {
                iconId: 'definition',
                part: 'right'
            },
            {
                iconId: 'fullscreen',
                part: 'right'
            },
            {
                iconId: 'globalFullscreen',
                part: 'right'
            }
        ]
    }
};

/**
 * flv 预览
 */ var hlsRecTemplate = {
    autoFocus: 3,
    // poster:
    //   "https://img2.baidu.com/it/u=3209353042,356122753&fm=253&fmt=auto&app=138&f=JPEG?w=889&h=500",
    footer: {
        btnList: [
            {
                iconId: 'play',
                part: 'left'
            },
            {
                iconId: 'capturePicture',
                part: 'left'
            },
            {
                iconId: 'volume',
                part: 'left'
            },
            {
                iconId: 'recordvideo',
                part: 'left'
            },
            {
                iconId: 'zoom',
                part: 'left'
            },
            {
                iconId: 'streamType',
                part: 'right'
            },
            {
                iconId: 'speed',
                part: 'right'
            },
            {
                iconId: 'fullscreen',
                part: 'right'
            },
            {
                iconId: 'globalFullscreen',
                part: 'right'
            }
        ]
    }
};

/**
 * pc 预览
 */ var pcLive = {
    autoFocus: 3,
    header: {
        // color: "yellow",
        // activeColor: "green",
        // backgroundColor: "green",
        btnList: [
            {
                iconId: 'deviceID',
                part: 'left'
            },
            {
                iconId: 'deviceName',
                part: 'left'
            },
            {
                iconId: 'live',
                part: 'right'
            },
            {
                iconId: 'recDropdown',
                part: 'right'
            },
            {
                iconId: 'alarmMessage',
                part: 'right'
            }
        ]
    },
    footer: {
        // color: "green",
        // // activeColor: "green",
        // backgroundColor: "pink",
        btnList: [
            {
                iconId: 'play',
                part: 'left'
            },
            {
                iconId: 'capturePicture',
                part: 'left'
            },
            {
                iconId: 'sound',
                part: 'left'
            },
            {
                iconId: 'pantile',
                part: 'left'
            },
            {
                iconId: 'recordvideo',
                part: 'left'
            },
            {
                iconId: 'talk',
                part: 'left'
            },
            {
                iconId: 'broadcast',
                part: 'left'
            },
            {
                iconId: 'zoom',
                part: 'left'
            },
            {
                iconId: 'hd',
                part: 'right'
            },
            {
                iconId: 'webExpend',
                part: 'right'
            },
            {
                iconId: 'expend',
                part: 'right'
            }
        ]
    }
};

/**
 * pc 回放
 */ var pcRec = {
    header: {
        // color: DEFAULT_COLOR,
        // activeColor: DEFAULT_ACTIVE_COLOR,
        btnList: [
            {
                iconId: 'deviceID',
                part: 'left'
            },
            {
                iconId: 'deviceName',
                part: 'left'
            },
            {
                iconId: 'live',
                part: 'right'
            },
            {
                iconId: 'recDropdown',
                part: 'right'
            },
            {
                iconId: 'recList',
                part: 'right'
            },
            {
                iconId: 'alarmMessage',
                part: 'right'
            }
        ]
    },
    footer: {
        // color: DEFAULT_COLOR,
        // activeColor: DEFAULT_ACTIVE_COLOR,
        btnList: [
            {
                iconId: 'play',
                part: 'left'
            },
            {
                iconId: 'capturePicture',
                part: 'left'
            },
            {
                iconId: 'sound',
                part: 'left'
            },
            {
                iconId: 'pantile',
                part: 'left',
                isrender: 0
            },
            {
                iconId: 'recordvideo',
                part: 'left'
            },
            {
                iconId: 'zoom',
                part: 'left'
            },
            {
                iconId: 'aiChat',
                part: 'left'
            },
            {
                iconId: 'streamType',
                part: 'right'
            },
            {
                iconId: 'speed',
                part: 'right'
            },
            {
                iconId: 'webExpend',
                part: 'right'
            },
            {
                iconId: 'expend',
                part: 'right'
            }
        ]
    }
};

/**
 * mobile 预览
 */ var mobileLive = {
    header: {
        // color: DEFAULT_COLOR,
        // activeColor: DEFAULT_ACTIVE_COLOR,
        btnList: [
            {
                iconId: 'deviceID',
                part: 'left'
            },
            {
                iconId: 'deviceName',
                part: 'left'
            }
        ]
    },
    footer: {
        // color: DEFAULT_COLOR,
        // activeColor: DEFAULT_ACTIVE_COLOR,
        btnList: [
            {
                iconId: 'play',
                part: 'left'
            },
            {
                iconId: 'capturePicture',
                part: 'left'
            },
            {
                iconId: 'sound',
                part: 'left'
            },
            {
                iconId: 'pantile',
                part: 'left'
            },
            {
                iconId: 'recordvideo',
                part: 'left'
            },
            {
                iconId: 'talk',
                part: 'left'
            },
            {
                iconId: 'broadcast',
                part: 'left'
            },
            {
                iconId: 'zoom',
                part: 'left'
            },
            {
                iconId: 'hd',
                part: 'right'
            },
            {
                iconId: 'webExpend',
                part: 'right'
            }
        ]
    }
};

/**
 * mobile 回放
 */ var mobileRec = {
    header: {
        // color: DEFAULT_COLOR,
        // activeColor: DEFAULT_ACTIVE_COLOR,
        btnList: [
            {
                iconId: 'deviceID',
                part: 'left'
            },
            {
                iconId: 'deviceName',
                part: 'left'
            },
            {
                iconId: 'rec',
                part: 'right'
            },
            {
                iconId: 'cloudRec',
                part: 'right'
            },
            {
                iconId: 'cloudRecord',
                part: 'right'
            }
        ]
    },
    footer: {
        // color: DEFAULT_COLOR,
        // activeColor: DEFAULT_ACTIVE_COLOR,
        btnList: [
            {
                iconId: 'play',
                part: 'left'
            },
            {
                iconId: 'capturePicture',
                part: 'left'
            },
            {
                iconId: 'sound',
                part: 'left'
            },
            {
                iconId: 'recordvideo',
                part: 'left'
            },
            {
                iconId: 'zoom',
                part: 'left'
            },
            {
                iconId: 'aiChat',
                part: 'left'
            },
            {
                iconId: 'streamType',
                part: 'right'
            },
            {
                iconId: 'speed',
                part: 'right'
            },
            {
                iconId: 'webExpend',
                part: 'right'
            }
        ]
    }
};

/**
 * 安防版(预览/回放)
 */ var security = {
    header: {
        // color: DEFAULT_COLOR,
        // activeColor: DEFAULT_ACTIVE_COLOR,
        btnList: [
            {
                iconId: 'deviceID',
                part: 'left'
            },
            {
                iconId: 'deviceName',
                part: 'left'
            }
        ]
    },
    footer: {
        // color: DEFAULT_COLOR,
        // activeColor: DEFAULT_ACTIVE_COLOR,
        btnList: [
            {
                iconId: 'play',
                part: 'left'
            },
            {
                iconId: 'talk',
                part: 'left'
            },
            {
                iconId: 'sound',
                part: 'left'
            },
            {
                iconId: 'capturePicture',
                part: 'left'
            },
            {
                iconId: 'recordvideo',
                part: 'left'
            },
            {
                iconId: 'zoom',
                part: 'left'
            },
            {
                iconId: 'hd',
                part: 'right'
            },
            {
                iconId: 'webExpend',
                part: 'right'
            }
        ]
    }
};

/**
 * 语音版（预览）
 */ var voice = {
    header: {
        // color: DEFAULT_COLOR,
        // activeColor: DEFAULT_ACTIVE_COLOR,
        btnList: [
            {
                iconId: 'deviceID',
                part: 'left'
            },
            {
                iconId: 'deviceName',
                part: 'left'
            }
        ]
    },
    footer: {
        // color: DEFAULT_COLOR,
        // activeColor: DEFAULT_ACTIVE_COLOR,
        btnList: [
            {
                iconId: 'play',
                part: 'left'
            },
            {
                iconId: 'talk',
                part: 'left'
            },
            {
                iconId: 'sound',
                part: 'left'
            },
            {
                iconId: 'webExpend',
                part: 'right'
            }
        ]
    }
};

/**
 * standard 做特殊处理
 *
 * WARN： 除了 'deviceID', 'deviceName'， 'rec', 'cloudRec', 'cloudRecord' 做特殊处理, 只能放置在顶部， 其它不做处理，如果配置渲染的有问题需要开发者自行修改
 * FIXME: 暂时不去重， 让开发者自己去修改
 */ var TEMPLATES = {
    pcLive: pcLive,
    pcRec: pcRec,
    mobileLive: mobileLive,
    mobileRec: mobileRec,
    security: security,
    voice: voice
};

function _inherits$s(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$s(subClass, superClass);
}
function _set_prototype_of$s(o, p) {
    _set_prototype_of$s = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$s(o, p);
}
/**
 * 截图控件
 * @category Content
 */ var Content = /*#__PURE__*/ function(EventEmitter) {
    _inherits$s(Content, EventEmitter);
    function Content(options) {
        var _this;
        _this = EventEmitter.call(this) || this, _this._scaleMode = 0, _this._cleanUpResizeObserver = null, _this._originWidth = 0, _this._originHeight = 0, _this._width = 0, _this._height = 0;
        _this.options = options;
        _this._scaleMode = options.scaleMode || 0;
        _this.$wrapper = document.createElement('div');
        _this.$wrapper.className = "" + PREFIX_CLASS + "-content-wrapper";
        _this.$content = document.createElement('div');
        _this.$content.className = "" + PREFIX_CLASS + "-content";
        _this.$video = document.createElement('div');
        _this.$video.className = "" + PREFIX_CLASS + "-content-video";
        _this.$content.appendChild(_this.$video);
        _this.$wrapper.appendChild(_this.$content);
        if (typeof options.getContainer === 'function') {
            var $popupContainer = options.getContainer();
            $popupContainer.appendChild(_this.$wrapper);
        }
        _this.on(EVENTS.videoInfo, function(originWidth, originHeight) {
            _this.rerender(originWidth, originHeight);
        });
        // prettier-ignore
        _this._cleanUpResizeObserver = Utils.resizeObserver(_this.$wrapper, throttle(function() {
            _this.rerender();
        }, 20));
        return _this;
    }
    var _proto = Content.prototype;
    /**
   * 重新画面区域
   * @param {number} originWidth 画面宽度
   * @param {number} originHeight 画面高度
   * @returns {void}
   */ _proto.rerender = function rerender(originWidth, originHeight) {
        if (originWidth === void 0) originWidth = 0;
        if (originHeight === void 0) originHeight = 0;
        var width = this.$wrapper.clientWidth;
        var height = this.$wrapper.clientHeight;
        // 防止多次渲染
        if (this._width === width && this._height === height && this._originWidth === originWidth && this._originHeight === originHeight) return;
        this._width = width;
        this._height = height;
        if (originWidth > 0 && originHeight > 0) {
            this._originWidth = originWidth;
            this._originHeight = originHeight;
        }
        // 默认是1
        // 视频画面做等比缩放后,高或宽对齐canvas区域,画面不被拉伸,但有黑边
        var objectFill = 'contain';
        // 视频画面完全填充canvas区域,画面会被拉伸
        if (this._scaleMode === THEME_SCALE_MODE_TYPE.full) {
            objectFill = 'fill';
        }
        // 视频画面做等比缩放后,完全填充canvas区域,画面不被拉伸,没有黑边,但画面显示不全
        if (this._scaleMode === THEME_SCALE_MODE_TYPE.fullAuto) {
            objectFill = 'cover';
        }
        //
        if (width > 0 && height > 0 && this._originWidth > 0 && this._originHeight > 0 && this.$video) {
            var left = (width - this._originWidth) / 2;
            var top = (height - this._originHeight) / 2;
            var wScale = width / this._originWidth;
            var hScale = height / this._originHeight;
            var scale = wScale > hScale ? hScale : wScale;
            //
            if (!(this._scaleMode === THEME_SCALE_MODE_TYPE.auto)) {
                if (wScale !== hScale) {
                    scale = wScale + ',' + hScale;
                }
            }
            //
            if (this._scaleMode === THEME_SCALE_MODE_TYPE.fullAuto) {
                scale = wScale > hScale ? wScale : hScale;
            }
            this.$video.style.cssText += "\n        width: " + this._originWidth + "px;\n        height: " + this._originHeight + "px;\n        position: absolute;\n        object-fit:" + objectFill + ";\n        left: " + left + "px;\n        top: " + top + "px;\n        transform-origin: 50% 50%;\n        transform: scale(" + scale + ");\n      ";
            this.emit(EVENTS.control.contentRerender, {
                scaleMode: this._scaleMode,
                objectFill: objectFill,
                scale: scale,
                width: this._originWidth,
                height: this._originHeight
            });
        }
    };
    _proto.setScaleMode = function setScaleMode(scaleMode) {
        if (scaleMode === void 0) scaleMode = 0;
        this._scaleMode = scaleMode;
        this.rerender();
    };
    _proto.destroy = function destroy() {
        var _this_$wrapper;
        if (this._cleanUpResizeObserver) {
            this._cleanUpResizeObserver.unobserve();
            // this._cleanUpResizeObserver.disconnect();
            this._cleanUpResizeObserver = null;
        }
        if (this.$video) {
            this.$video.remove();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this.$video = null;
        }
        if (this.$content) {
            this.$content.remove();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this.$content = null;
        }
        (_this_$wrapper = this.$wrapper) == null ? void 0 : _this_$wrapper.remove();
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        this.$wrapper = null;
        this.emit(EVENTS.control.contentDestroy);
        this.removeAllListeners();
    };
    return Content;
}(EventEmitter);

function _extends$v() {
    _extends$v = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$v.apply(this, arguments);
}
function _inherits$r(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$r(subClass, superClass);
}
function _set_prototype_of$r(o, p) {
    _set_prototype_of$r = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$r(o, p);
}
/**
 * 更多控件
 * @category Control
 */ var More = /*#__PURE__*/ function(Control) {
    _inherits$r(More, Control);
    function More(options) {
        var _this;
        _this = Control.call(this, _extends$v({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'more'
        })) || this, _this.list = [];
        _this.options = options;
        _this._render();
        return _this;
    }
    var _proto = More.prototype;
    _proto._render = function _render() {
        var _this = this;
        var _this_locale, _this_locale1;
        this.$container.innerHTML = Utils.isMobile ? IconComponents.more({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_MORE
        }) : IconComponents.moreDot({
            title: (_this_locale1 = this.locale) == null ? void 0 : _this_locale1.BTN_MORE
        });
        this.picker = new Picker(this.$container, {
            getPopupContainer: function getPopupContainer() {
                return _this.$container;
            },
            trigger: Utils.isMobile ? 'click' : 'hover',
            wrapClassName: PREFIX_CLASS + "-more " + this.options.wrapClassName,
            open: !!this.options.open,
            isMobile: false,
            offset: this.options.offset || [
                0,
                0
            ],
            placement: this.options.placement || 'tr',
            onOpenChange: this.options.onOpenChange
        });
        if (this.picker.$body) {
            this.$panel = document.createElement('div');
            this.$panel.classList.add("" + PREFIX_CLASS + "-more-panel");
            this.picker.$body.appendChild(this.$panel);
            this.picker.$body.addEventListener('dblclick', this._onDBlClick);
        }
    // debug
    };
    /**
   * 添加
   * @param control
   */ _proto.add = function add(key, part, control, props) {
        this.list.unshift({
            part: part,
            key: key,
            control: control,
            width: props.width,
            height: props.height
        });
    };
    /**
   * 移除
   * @param control
   */ _proto.remove = function remove(control) {
        var index = this.list.findIndex(function(item) {
            return item.control === control;
        });
        if (index !== -1) {
            this.list.splice(index, 1);
        }
    };
    _proto.destroy = function destroy() {
        this.list = [];
        if (this.picker) {
            var _this_picker_$body;
            (_this_picker_$body = this.picker.$body) == null ? void 0 : _this_picker_$body.removeEventListener('dblclick', this._onDBlClick);
            this.picker.destroy();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this.picker = null;
        }
        Control.prototype.destroy.call(this);
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
    // this._options.onClick?.(e);
    };
    return More;
}(Control);

/**
 * 函数防抖
 *
 * 在 `wait` 毫秒内被重复调用时，只有最后一次调用会在静默期结束后真正执行。
 * 常用于高频事件（resize / mousemove / input）里收敛真正的工作量。
 *
 * @param {Function} func 需要防抖的函数
 * @param {number} wait 静默期（毫秒）
 * @typeParam T - 函数类型，返回值保持与原函数一致
 * @returns {Function} 包装后的函数（额外带 `cancel()`，用于在销毁阶段中止挂起的调用）
 *
 * @remarks
 * - 返回的函数**不保留**原函数的返回值：防抖后同步拿不到结果，需要结果请自行用回调/事件承接。
 * - 定时器句柄显式初始化为 `null`，且 `cancel()` 之后可再次触发，避免 strict 模式下的未初始化引用。
 *
 * @example
 * ```ts
 * const onResize = debounce(() => doLayout(), 200);
 * window.addEventListener('resize', onResize);
 * // 销毁阶段务必调用，否则最后一次挂起的调用会在组件卸载后仍然执行
 * onResize.cancel();
 * ```
 */ function debounce(func, wait) {
    // 显式初始化为 null：未初始化时 clearTimeout(undefined) 虽然不报错，
    // 但类型上会退化为 any，且无法表达「当前没有挂起调用」这一状态
    var timeout = null;
    var debounced = function debounced() {
        var _this = this;
        for(var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++){
            args[_key] = arguments[_key];
        }
        if (timeout !== null) clearTimeout(timeout);
        timeout = setTimeout(function() {
            timeout = null;
            func.apply(_this, args);
        }, wait);
    };
    debounced.cancel = function() {
        if (timeout !== null) {
            clearTimeout(timeout);
            timeout = null;
        }
    };
    return debounced;
}

/**
 * UUID 生成（RFC 4122 v4）
 *
 * 按可用性三级降级：
 *
 * | 顺序 | 实现                     | 说明                                                          |
 * | ---- | ------------------------ | ------------------------------------------------------------- |
 * | 1    | `crypto.randomUUID()`    | 原生实现，最快；**仅在安全上下文（HTTPS / localhost）可用**   |
 * | 2    | `crypto.getRandomValues` | 密码学强度随机数手工组装；HTTP 页面下也可用                   |
 * | 3    | `Math.random()`          | 兜底，**不具密码学强度**，只适合做 DOM id 这类无安全要求的标识 |
 *
 * 之所以不能只用 `crypto.randomUUID()`：播放器会被嵌到 HTTP 页面里，
 * 那种场景下它是 `undefined`，必须有降级路径。
 *
 * @remarks 用 `crypto` 而非 `window.crypto`，以便在 worker 中也能工作（worker 里没有 `window`）。
 */ /** 0~255 对应的两位十六进制查表，避免每个字节都做一次 toString + 手工补零 */ var HEX_BY_BYTE = [];
for(var i = 0; i < 256; i++){
    // + 0x100 保证结果是三位，再切掉首位，等价于补零到两位（不用 padStart，es5 目标下它需要 polyfill）
    HEX_BY_BYTE.push((i + 0x100).toString(16).slice(1));
}
/**
 * 取 16 个随机字节
 *
 * @returns 长度为 16 的字节数组，每项 0~255
 */ function randomBytes() {
    var bytes = [];
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        var buffer = new Uint8Array(16);
        crypto.getRandomValues(buffer);
        for(var i = 0; i < 16; i++){
            bytes.push(buffer[i]);
        }
        return bytes;
    }
    // 兜底：不具密码学强度，不要用于 token / 密钥一类场景
    for(var i1 = 0; i1 < 16; i1++){
        bytes.push(Math.floor(Math.random() * 256));
    }
    return bytes;
}
/**
 * 把 16 个字节按 v4 规范格式化成 `8-4-4-4-12`
 *
 * 会就地改写第 6、8 个字节以写入版本号与变体位。
 *
 * @param bytes - 长度为 16 的字节数组
 * @returns 形如 `xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx` 的字符串，`y` 为 8/9/a/b
 */ function bytesToUuid(bytes) {
    // 版本号固定为 4（高 4 位置为 0100）
    bytes[6] = bytes[6] & 0x0f | 0x40;
    // 变体固定为 RFC 4122（高 2 位置为 10）
    bytes[8] = bytes[8] & 0x3f | 0x80;
    var out = '';
    for(var i = 0; i < 16; i++){
        // 8-4-4-4-12 的分组位置
        if (i === 4 || i === 6 || i === 8 || i === 10) out += '-';
        out += HEX_BY_BYTE[bytes[i]];
    }
    return out;
}
/**
 * 生成一个 v4 UUID
 *
 * @returns 36 位小写 UUID，形如 `f47ac10b-58cc-4372-a567-0e02b2c3d479`
 * @example
 * ```ts
 * import uuid from '@/utils/uuid';
 *
 * uuid(); // '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d'
 * ```
 */ function uuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return bytesToUuid(randomBytes());
}

function _extends$u() {
    _extends$u = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$u.apply(this, arguments);
}
// const EVENTENUM = {
//   // ALRAM报警录像 TIMIING定时录像 CAR车 HD人形
//   ALRAM: 0,
//   TIMIING: 1,
//   CAR: 2,
//   HD: 3,
// }
/**
 * @description 合并相邻两个片段（结束时间 = 下一个片段的开始时间）
 * @param {any[]} list 回放片段
 * @param {number} timeZone 时区
 */ function mergeTimes(list, timeZone) {
    if (timeZone === void 0) timeZone = 0;
    // prettier-ignore
    return (list || []).map(function(item) {
        var _item_videoType;
        return _extends$u({}, item, {
            // 防止字段重复
            EVENT_TYPE: (_item_videoType = item.videoType) != null ? _item_videoType : item.type,
            // 加上时区差（中国以外的地区设备）
            startTime: item.startTime - (timeZone || 0) * 3600,
            endTime: item.endTime - (timeZone || 0) * 3600
        });
    }).sort(function(a, b) {
        return a.startTime - b.startTime;
    });
// 因为要展示卡片和个数
// .reduce((acc, current) => {
//   // 合并相邻没有间隔的片段
//   const last = acc[acc.length - 1];
//   if (last && last.endTime >= current.startTime) {
//     // 合并相邻的区间
//     last.endTime = current.endTime;
//   } else {
//     // 添加新的区间
//     acc.push(current);
//   }
//   return acc;
// }, []);
}

/**
 * @file wss 取流地址拼装器
 * @since 9.0.14 (OPOOL-11457)
 *
 * 设计要点：
 *  - 系统参数 (ssn / auth / biz / cln / stream / devecdh) 无条件写入
 *  - 业务参数 (wsParams) 命中系统参数白名单时被忽略并 warn
 *  - key / value 走 encodeURIComponent
 *  - 拼接后去除多余的 &&
 */ /**
 * 系统参数白名单：业务自定义 wsParams 命中此列表的 key 会被过滤丢弃
 *
 * 保留字含义：
 *   - ssn / auth / biz / cln / stream : 服务端参数，业务不能篡改 SDK 决策
 *   - devecdh                          : 全链路加密拼接结果，由 SDK 内部生成
 */ var SYSTEM_PARAM_KEYS = [
    'ssn',
    'auth',
    'biz',
    'cln',
    'stream',
    'devecdh'
];
var SYSTEM_PARAM_SET = new Set(SYSTEM_PARAM_KEYS);
/**
 * 过滤掉命中白名单的业务 key（防止业务覆盖系统参数）
 */ function filterUserParams(userParams, onConflict) {
    var result = {};
    Object.keys(userParams).forEach(function(key) {
        if (SYSTEM_PARAM_SET.has(key)) {
            return;
        }
        result[key] = userParams[key];
    });
    return result;
}
/**
 * 将 value 安全转字符串
 *  - undefined / null → ''
 *  - object → JSON.stringify 兜底（实际不期望传入对象，作防御）
 */ function stringifyValue(v) {
    if (v === undefined || v === null) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    try {
        return JSON.stringify(v);
    } catch (unused) {
        return '';
    }
}
/**
 * 单条 key=value 编码
 */ function encodeKV(key, value) {
    return encodeURIComponent(key) + "=" + encodeURIComponent(stringifyValue(value));
}
/**
 * 把 wsParams 归一为 object，非对象一律视作空
 */ function normalizeUserParams(raw) {
    if (raw === undefined || raw === null) return {};
    if (Object.prototype.toString.call(raw) === '[object Object]') {
        return raw;
    }
    return {};
}
/**
 * 拼接 wss 取流地址
 *
 *  - 先写 base
 *  - 再追加 systemParams（无条件）
 *  - 最后追加业务 userParams（过滤白名单）
 *  - 整体走 encodeURIComponent，结果去重 &&，去掉末尾 ?/&
 *
 * @example
 *   buildStreamUrl({
 *     baseUrl: 'wss://xx.com/live?',
 *     systemParams: { ssn: 'tk', auth: 1, biz: 4, cln: 100, devecdh: '1' },
 *     userParams: { trace: 'pageA' },
 *   });
 *   // -> wss://xx.com/live?ssn=tk&auth=1&biz=4&cln=100&devecdh=1&trace=pageA
 */ function buildStreamUrl(opts) {
    var baseUrl = opts.baseUrl, systemParams = opts.systemParams, userParams = opts.userParams;
    var segments = [];
    // 1) 系统参数：无条件写入（undefined / null 跳过，空字符串保留）
    Object.keys(systemParams).forEach(function(key) {
        var v = systemParams[key];
        if (v === undefined || v === null) return;
        segments.push(encodeKV(key, v));
    });
    // 2) 业务参数：白名单过滤 + 编码
    var userObj = normalizeUserParams(userParams);
    var filtered = filterUserParams(userObj);
    Object.keys(filtered).forEach(function(key) {
        segments.push(encodeKV(key, filtered[key]));
    });
    if (segments.length === 0) return baseUrl;
    // 3) 拼接：根据 baseUrl 是否已有 ? 决定连接符
    var sep = baseUrl.includes('?') ? '&' : '?';
    var url = baseUrl + sep + segments.join('&');
    // 4) 收尾：去重 &&、去除末尾 ? 或 &
    url = url.replace(/&{2,}/g, '&').replace(/[?&]+$/, '');
    return url;
}

function asyncGeneratorStep$9(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator$9(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep$9(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep$9(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _defineProperties$7(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$7(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$7(Constructor.prototype, protoProps);
    return Constructor;
}
function _extends$t() {
    _extends$t = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$t.apply(this, arguments);
}
function _instanceof$1(left, right) {
    "@swc/helpers - instanceof";
    if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
        return !!right[Symbol.hasInstance](left);
    } else return left instanceof right;
}
function _ts_generator$9(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
var DOMAIN = 'https://open.ys7.com';
var API = {
    getAppKey: '/api/service/appKey/get',
    /** 获取单个设备信息 https://open.ys7.com/help/672 */ getDeviceInfo: '/api/lapp/device/info',
    /** 获取备用地址 */ getStreamAddressList: '/api/service/media/stream/server/info?version=2.0&protocol=4',
    /** 获取设备能力集 https://open.ys7.com/help/678 */ getDeviceCapacity: '/api/lapp/device/capacity',
    /** 设置视频清晰度 https://open.ys7.com/help/2286 */ setVideoLevel: '/api/v3/device/setVideoLevel',
    /** 私有协议换 wss 协议取流地址 */ ezopen: '/api/lapp/live/url/ezopen',
    /** 获取云录制回放片段 https://open.ys7.com/help/2043 */ getCloudRecordTimes: '/api/service/cloudrecord/video/info/list',
    /** 获取云录制文件上传地址 */ getCloudUploadUrl: '/api/service/cloud/upload/url',
    /** 获取云存储回放片段 https://open.ys7.com/help/1422 */ getCloudTimes: '/api/lapp/video/by/time',
    /** 获取本地回放片段 https://open.ys7.com/help/3922 */ getLocalRecTimes: '/api/v3/device/local/video/unify/query',
    /** 获取设备视频质量查询接口 https://open.ys7.com/help/1478 */ getDeviceList: '/api/lapp/device/camera/list',
    /** 镜像翻转 https://open.ys7.com/help/681 */ ptzMirror: '/api/lapp/device/ptz/mirror',
    /** 获取设备清晰度列表 */ getDeviceSupportQuality: '/api/service/device/capacity/video/quality',
    /* 本地回放 / 云存储 按月查询是否有数据 https://open.ys7.com/help/4329 */ getSdkCloudMonth: '/api/v3/open/cloud/video/exist/query/month',
    /* 云录制 按月查询是否有数据 https://open.ys7.com/help/2042 */ getCloudRecordMonth: '/api/service/cloudrecord/video/exist/month',
    /** 查询默认语音列表 https://open.ys7.com/help/1247 */ queryVoiceList: '/api/lapp/voice/query',
    /** 临时语音下发 https://open.ys7.com/help/1252 */ sendVoiceOnce: '/api/lapp/voice/sendonce',
    /** 语音文件下发 https://open.ys7.com/help/1253 */ sendVoice: '/api/lapp/voice/send',
    /** 查询设备云存储信息 https://open.ys7.com/help/1404 */ getCloudInfo: '/api/lapp/cloud/v2/storage/device/info',
    /** 按设备获取告警消息列表 https://open.ys7.com/help/987 */ getAlarmList: '/api/lapp/alarm/device/list',
    /** 即时云抓拍(设备抓拍图片,支持生命周期) https://open.ys7.com/help/5235  */ captureSave: '/api/service/open/capture/device/capture',
    /** 创建抓图任务(批量/定时抓拍计划)  https://open.ys7.com/help/1390 */ createCaptureTask: '/api/service/cloudrecord/pic/capture/task',
    /** 查询存储空间列表(云抓拍/设备抓图等空间) https://open.ys7.com/help/5230 */ getSpaceList: '/api/service/open/storage/engine/space/listById',
    /** 获取播放地址 https://open.ys7.com/help/1414 */ getAddress: '/api/lapp/v2/live/address/get',
    /** 获取 CDN 加速直播地址 */ getCDNLiveAddress: '/api/service/media/live/cdn/config',
    /** 获取 CDN 加速回放地址 */ getCDNRecordAddress: '/api/service/media/live/record/cdn/config',
    /** 查询直播间断流信息（仅萤石直播间地址，单用户 QPS 限制 5 次/秒） */ getStreamInterruptInfo: '/api/service/media/streammanage/interrupt/info'
};
/**
 * 客户端自动切换清晰度
 */ var EZVIZ_CLIENT_AUTO_VIDEO_LEVEL = {
    level: 'auto',
    name: 'VIDEO_LEVEL_AUTO',
    streamTypeIn: 1
};
var Services = /*#__PURE__*/ function() {
    function Services(options) {
        // 对切换 host  domain 等会有问题
        this.deviceCapacity = {};
        this.deviceInfo = {};
        this.videoLevelList = {};
        /** 取流机房地址（主机房在第一个），按设备通道缓存 */ this.streamAddressList = {};
        this._options = {};
        this._controllers = [];
        /** 在途的模板请求，新请求发起前中止上一个 */ this._templateAbortController = null;
        this._url = '';
        /** 在飞的能力集请求，key 同 {@link getKeyName} */ this._capacityPromises = new Map();
        this.updateOptions(options);
        this.videoLevelList[this.getKeyName] = this._options.videoLevelList || [];
    }
    var _proto = Services.prototype;
    /**
   * @param {ServicesOptions} options 配置
   */ _proto.updateOptions = function updateOptions(options) {
        this._options = deepmerge.all([
            {
                baseURL: DOMAIN
            },
            this._options,
            options || {}
        ], {
            clone: false
        });
        if (this._options.url) this.url = this._options.url;
        if (!this._options.baseURL) {
            this._options.baseURL = DOMAIN;
        }
        this._options.baseURL = this._options.baseURL.replace(/\/$/, '');
    };
    /**
   * @description fetch请求
   * @param {string} url  请求地址
   * @param {RequestInit} options  请求参数
   * @private
   */ _proto._fetch = function _fetch() {
        return _async_to_generator$9(function(url, options) {
            var _this, fetchUrl, controller, signal, outerSignal, headers, fetchOptions;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        _this = this;
                        if (options === void 0) options = {};
                        fetchUrl = /http[s]?:\/\//.test(url) ? url : "" + this._options.baseURL + url;
                        controller = new AbortController();
                        signal = controller.signal;
                        this._controllers.push(controller);
                        // 调用方传入的 signal 与内部 controller 联动：任一方中止都会中止本次请求（abortAll 仍然有效）
                        outerSignal = options == null ? void 0 : options.signal;
                        if (outerSignal) {
                            if (outerSignal.aborted) controller.abort(outerSignal.reason);
                            else outerSignal.addEventListener('abort', function() {
                                return controller.abort(outerSignal.reason);
                            }, {
                                once: true
                            });
                        }
                        // 当headers为null时，不构造headers对象
                        // 当sdkType不为'base'时，不构造headers对象
                        headers = (options == null ? void 0 : options.headers) === null ? {} : _extends$t({
                            clientType: this._options.clientType || 'ezuikit'
                        }, this._options.accessToken ? {
                            accessToken: this._options.accessToken
                        } : {}, {
                            deviceSerial: this.urlInfo.deviceSerial,
                            localIndex: this.urlInfo.channelNo
                        }, (options == null ? void 0 : options.headers) || {});
                        fetchOptions = _extends$t({}, options || {}, {
                            headers: _extends$t({}, headers),
                            signal: signal
                        });
                        // 除云录制日历查询接口以外，物联云其他接口都不携带headers
                        if (this._options.sdkType !== 'base' && !url.includes('/api/service/cloudrecord/video/exist/month')) {
                            delete fetchOptions.headers;
                            delete fetchOptions.signal;
                        }
                        return [
                            4,
                            fetch(fetchUrl, fetchOptions).finally(function() {
                                var index = _this._controllers.findIndex(function(item) {
                                    return item === controller;
                                });
                                if (index > -1) {
                                    _this._controllers.splice(index, 1);
                                }
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * @description get请求
   * @param {string} url 请求地址
   */ _proto.get = function get() {
        return _async_to_generator$9(function(url, options) {
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (options === void 0) options = {};
                        return [
                            4,
                            this._fetch(url, _extends$t({}, options || {}, {
                                method: 'get'
                            }))
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * @description post请求
   * @param {string} url 请求地址
   */ _proto.post = function post() {
        return _async_to_generator$9(function(url, options) {
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (options === void 0) options = {};
                        return [
                            4,
                            this._fetch(url, _extends$t({}, options || {}, {
                                method: 'post'
                            }))
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * @description pust请求
   * @param {string} url 请求地址
   */ _proto.put = function put() {
        return _async_to_generator$9(function(url, options) {
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (options === void 0) options = {};
                        return [
                            4,
                            this._fetch(url, _extends$t({}, options || {}, {
                                method: 'put'
                            }))
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * @description delete请求
   * @param {string} url 请求地址
   */ _proto.delete = function _delete() {
        return _async_to_generator$9(function(url, options) {
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (options === void 0) options = {};
                        return [
                            4,
                            this._fetch(url, _extends$t({}, options || {}, {
                                method: 'delete'
                            }))
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    // ------------------------------------------------------------------------------------------------------------
    //  API
    // ------------------------------------------------------------------------------------------------------------
    /**
   * 获取开放平台轻应用模板数据
   * @param id 开放平台轻应用模板id （https://open.ys7.com/console/ezuikit/template.html）
   * @returns
   */ _proto.getThemeDataByTemplate = function getThemeDataByTemplate(id) {
        return _async_to_generator$9(function() {
            var _this__options_token_httpToken, _this__options_token, // 中止上一个在途的模板请求（重复渲染 / 切换模板时只保留最后一次）；destroy 时由 abortAll 中止
            _this__templateAbortController, accessToken, url, controller;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        accessToken = this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_httpToken = _this__options_token.httpToken) == null ? void 0 : _this__options_token_httpToken.url);
                        // 查询参数逐个 encodeURIComponent，防止 `&` `#` `=` 等字符注入额外参数或截断 URL（SECURITY_AUDIT M1）
                        // 不用 `new URL()`：env.domain 允许为空（同源相对路径）或带路径前缀，URL 构造会抛错或丢掉前缀
                        url = "/api/service/media/template/getDetail?accessToken=" + encodeURIComponent(String(accessToken)) + "&id=" + encodeURIComponent(String(id));
                        (_this__templateAbortController = this._templateAbortController) == null ? void 0 : _this__templateAbortController.abort();
                        controller = new AbortController();
                        this._templateAbortController = controller;
                        return [
                            4,
                            this.get(url, {
                                signal: controller.signal
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).then(function(res) {
                                if (res.meta) {
                                    var _res_data_footer, _res_data;
                                    if (((_res_data = res.data) == null ? void 0 : (_res_data_footer = _res_data.footer) == null ? void 0 : _res_data_footer.btnList) && utilsTools.isMobile()) {
                                        var // 兼容已经更新的新规范， 9.x 中不在支持
                                        _res_data_footer1, _res_data1;
                                        (_res_data1 = res.data) == null ? void 0 : (_res_data_footer1 = _res_data1.footer) == null ? void 0 : _res_data_footer1.btnList.forEach(function(btn, index) {
                                            if (btn.iconId === 'webExpend') {
                                                var _res_data_footer, _res_data;
                                                ((_res_data = res.data) == null ? void 0 : (_res_data_footer = _res_data.footer) == null ? void 0 : _res_data_footer.btnList)[index] = {};
                                            } else if (btn.iconId === 'expend') {
                                                btn.iconId = 'webExpend';
                                            }
                                        });
                                    }
                                    return res.data || null;
                                }
                                return null;
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 获取设备能力集 https://open.ys7.com/help/678
   * @returns {Promise<EzvizDeviceCapacity>}
   *
   * 9.0.14 (OPOOL-11457): 在飞 Promise 去重
   *   - 同一时刻多个 caller (getEzopenUrl 前置 await + _deviceSerialChangeServices) 复用同一次 HTTP
   *   - 请求结束（无论成功失败）后清空缓存，允许后续新一轮调用重新发起
   *   - 成功后自动把结果回填到 this._options.deviceCapacity，供 ECDH 判定复用
   */ _proto.getDeviceCapacity = function getDeviceCapacity() {
        return _async_to_generator$9(function() {
            var _this, key, pending;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        _this = this;
                        key = this.getKeyName;
                        if (this.deviceCapacity[key] && Object.keys(this.deviceCapacity[key]).length) {
                            return [
                                2,
                                this.deviceCapacity[key]
                            ];
                        }
                        // 在飞请求去重：同一设备通道的并发调用复用同一次 HTTP，请求结束后清除
                        pending = this._capacityPromises.get(key);
                        if (!pending) {
                            pending = this._fetchDeviceCapacity().finally(function() {
                                _this._capacityPromises.delete(key);
                            });
                            this._capacityPromises.set(key, pending);
                        }
                        return [
                            4,
                            pending
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    _proto._fetchDeviceCapacity = function _fetchDeviceCapacity() {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token, formData, response, res, cap, clientAutoVideoLevel;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        formData = new FormData();
                        formData.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video) || '');
                        formData.append('deviceSerial', this.urlInfo.deviceSerial);
                        _state.label = 1;
                    case 1:
                        _state.trys.push([
                            1,
                            4,
                            ,
                            5
                        ]);
                        return [
                            4,
                            this.post(API.getDeviceCapacity, {
                                body: formData,
                                headers: null
                            })
                        ];
                    case 2:
                        response = _state.sent();
                        return [
                            4,
                            response.json()
                        ];
                    case 3:
                        res = _state.sent();
                        cap = +res.code === 200 ? res.data : {};
                        this.deviceCapacity[this.getKeyName] = cap; // 副作用：回填 options 供 ECDH 判定复用
                        if ((cap == null ? void 0 : cap.support_device_auto_video_level) === '1' && /^ezopen:\/\//i.test(this._url)) {
                            // 客户端检查到卡顿时可以自动切换清晰度 和 设备端自动切换清晰度（level: 255）不一样 (只有私有流才会有)
                            clientAutoVideoLevel = (this.videoLevelList[this.getKeyName] || []).find(function(item) {
                                return item.level === EZVIZ_CLIENT_AUTO_VIDEO_LEVEL.level;
                            });
                            if (!clientAutoVideoLevel) {
                                if ((this.videoLevelList[this.getKeyName] || []).length > 0) {
                                    this.videoLevelList[this.getKeyName].push(EZVIZ_CLIENT_AUTO_VIDEO_LEVEL);
                                } else {
                                    this.videoLevelList[this.getKeyName] = [
                                        EZVIZ_CLIENT_AUTO_VIDEO_LEVEL
                                    ];
                                }
                            }
                        }
                        return [
                            2,
                            cap
                        ];
                    case 4:
                        _state.sent();
                        if (Object.keys(this.deviceCapacity[this.getKeyName] || {}).length === 0) this.deviceCapacity[this.getKeyName] = {};
                        // 失败降级为空能力集（不会被 isEcdhSupported 消费）
                        return [
                            2,
                            this.deviceCapacity[this.getKeyName]
                        ];
                    case 5:
                        return [
                            2
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 获取设备信息 https://open.ys7.com/help/672
   */ _proto.getDeviceInfo = function getDeviceInfo() {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token, formData, response, res, info;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (this.deviceInfo[this.getKeyName] && Object.keys(this.deviceInfo[this.getKeyName]).length) {
                            return [
                                2,
                                this.deviceInfo[this.getKeyName]
                            ];
                        }
                        formData = new FormData();
                        formData.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.global) || '');
                        formData.append('deviceSerial', this.urlInfo.deviceSerial);
                        _state.label = 1;
                    case 1:
                        _state.trys.push([
                            1,
                            4,
                            ,
                            5
                        ]);
                        return [
                            4,
                            this.post(API.getDeviceInfo, {
                                body: formData,
                                headers: null
                            })
                        ];
                    case 2:
                        response = _state.sent();
                        return [
                            4,
                            response.json()
                        ];
                    case 3:
                        res = _state.sent();
                        info = +res.code === 200 ? res.data : {};
                        this.deviceInfo[this.getKeyName] = info;
                        return [
                            2,
                            info
                        ];
                    case 4:
                        _state.sent();
                        if (Object.keys(this.deviceInfo[this.getKeyName] || {}).length === 0) this.deviceInfo[this.getKeyName] = {};
                        return [
                            2,
                            this.deviceInfo[this.getKeyName]
                        ];
                    case 5:
                        return [
                            2
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 获取设备清晰度列表接口
   * @returns {Promise<Array<EzvizVideoLevel>>}
   */ _proto.getDeviceSupportQuality = function getDeviceSupportQuality() {
        return _async_to_generator$9(function() {
            var _this, _this_videoLevelList_this_getKeyName, _this__options_token_deviceToken, _this__options_token, token, channelNo, deviceSerial, result;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        _this = this;
                        if ((_this_videoLevelList_this_getKeyName = this.videoLevelList[this.getKeyName]) == null ? void 0 : _this_videoLevelList_this_getKeyName.length) {
                            return [
                                2,
                                this.videoLevelList[this.getKeyName]
                            ];
                        }
                        token = this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video);
                        channelNo = this.urlInfo.channelNo;
                        deviceSerial = this.urlInfo.deviceSerial;
                        result = [];
                        return [
                            4,
                            this.get(API.getDeviceSupportQuality + ("?accessToken=" + token + "&deviceSerial=" + deviceSerial + "&channelNo=" + channelNo), {
                                headers: null
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).then(function(res) {
                                if (utilsTools.isEzvizUrl(_this._options.url) && utilsTools.isHttp(_this._options.url)) {
                                    var _res_meta;
                                    if (+(res == null ? void 0 : (_res_meta = res.meta) == null ? void 0 : _res_meta.code) !== 200) {
                                        _this.videoLevelList[_this.getKeyName] = [];
                                        return [];
                                    }
                                }
                                var tmpList = (res.meta && +res.meta.code === 200 && res.data && res.data.length > 0 ? res.data : VIDEO_LEVEL).map(function(item) {
                                    var _item_videoLevel;
                                    return _extends$t({}, item, {
                                        level: (_item_videoLevel = item.videoLevel) != null ? _item_videoLevel : item.level
                                    });
                                }); // 没值默认未上报能力集, 设置默认值
                                tmpList.forEach(function(item) {
                                    // js sdk 仅支持 [0-6], 如果有新的值需要重新开发补充， 更高的清晰度设置需要 服务端支持才可以
                                    if (+item.level > 6 || +item.level < 0) return;
                                    result.push(_extends$t({}, item, {
                                        name: VIDEO_LEVEL_NAME[item.level]
                                    }));
                                });
                                var list = result.sort(function(a, b) {
                                    return a.level > b.level ? 1 : -1;
                                });
                                var clientAutoVideoLevel = (_this.videoLevelList[_this.getKeyName] || []).find(function(item) {
                                    return item.level === EZVIZ_CLIENT_AUTO_VIDEO_LEVEL.level;
                                });
                                // 客户端检查到卡顿时  可以自动切换清晰度 和 设备端自动切换清晰度（level: 255）不一样 (只有私有流才会有)
                                if (clientAutoVideoLevel) list.push(clientAutoVideoLevel);
                                _this.videoLevelList[_this.getKeyName] = list;
                                return list;
                            }).catch(function() {
                                if (utilsTools.isEzvizUrl(_this._options.url) && utilsTools.isHttp(_this._options.url)) {
                                    _this.videoLevelList[_this.getKeyName] = [];
                                    return [];
                                }
                                // 兼容接口失败的情况
                                VIDEO_LEVEL.forEach(function(item) {
                                    result.push(_extends$t({}, item, {
                                        name: VIDEO_LEVEL_NAME[item.level]
                                    }));
                                });
                                _this.videoLevelList[_this.getKeyName] = result;
                                return result;
                            })
                        ];
                    case 1:
                        // prettier-ignore
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 镜像翻转 https://open.ys7.com/help/681
   * @param {number} command 镜像方向：0-上下, 1-左右, 2-中心 , 和设备报备的能力集有关，即使设备支持，但是没有报备也一样不支持
   * @returns 不等待接口结果，始终 resolve undefined
   */ _proto.postDevicePtzMirror = function postDevicePtzMirror(command) {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token, data;
            return _ts_generator$9(this, function(_state) {
                data = new FormData();
                data.append('command', command + '');
                data.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video) || '');
                data.append('deviceSerial', this.urlInfo.deviceSerial);
                data.append('channelNo', this.urlInfo.channelNo + '');
                this.post(API.ptzMirror, {
                    body: data
                });
                return [
                    2
                ];
            });
        }).call(this);
    };
    /**
   * 按月查询录像日历 （本地存储、云存储和云录制）
   * - 本地存储 / 云存储 https://open.ys7.com/help/4329
   * - 云录制 https://open.ys7.com/help/2042
   * @param recType 录像类型 -1 云录制 1-云存储，2-本地录像，3-关联录像
   * @param month 查询的月份，时间格式为：yyyy-MM
   * @param spaceId 云录制空间的 spaceId， 仅云录制需要
   * @returns 有录像的日期列表，如 `["2025-08-14", "2025-08-16"]`（云录制为接口原始 data）；失败时为 `[]`
   */ _proto.getRecordMonth = function getRecordMonth(recType, month, spaceId) {
        return _async_to_generator$9(function() {
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (!(recType === -1)) return [
                            3,
                            2
                        ];
                        return [
                            4,
                            this._getCloudRecordMonth(spaceId, month)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                    case 2:
                        return [
                            4,
                            this._getSdkCloudMonth(recType, month)
                        ];
                    case 3:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 按月查询录像日历(本地存储和云存储)
   *
   * 录像日历查询 {@link https://open.ys7.com/help/4329}
   * @param recType 回放源，0-云存储和本地录像，1-云存储，2-本地录像，3-关联录像
   * @param queryMonth 查询的月份，时间格式为：yyyy-MM
   * @returns
   */ _proto._getSdkCloudMonth = function _getSdkCloudMonth(recType, month) {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token, key;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        key = [
                            'all',
                            'cloud',
                            'local',
                            'relation'
                        ][recType];
                        return [
                            4,
                            this.get(API.getSdkCloudMonth + ("?accessToken=" + (this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video)) + "&deviceSerial=" + this.urlInfo.deviceSerial + "&channelNo=" + this.urlInfo.channelNo + "&recType=" + recType + "&queryMonth=" + month)).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).then(function(res) {
                                var _res_meta, _res_data;
                                if ((res == null ? void 0 : (_res_meta = res.meta) == null ? void 0 : _res_meta.code) === 200 && (res == null ? void 0 : (_res_data = res.data) == null ? void 0 : _res_data.length)) {
                                    return res.data.filter(function(item) {
                                        return item[key] === 1;
                                    }).reduce(function(acc, cur) {
                                        acc.push(cur.recDay);
                                        return acc;
                                    }, []);
                                }
                                return [];
                            }).catch(function() {
                                return [];
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 按月查询云录制日历查询接口 https://open.ys7.com/help/2042
   * @param spaceId 空间id,不填默认查询主空间下录像日历
   * @param month 查询的月份，时间格式为：yyyyMM / yyyy-MM / yyyy-MM
   * @returns
   */ _proto._getCloudRecordMonth = function _getCloudRecordMonth(spaceId, month) {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        month = month.replace(/-|\//gi, '');
                        return [
                            4,
                            this.get(API.getCloudRecordMonth + ("?month=" + month + (spaceId ? "&spaceId=" + spaceId : '')), {
                                headers: {
                                    accessToken: this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.global)
                                }
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).then(function(res) {
                                var _res_meta, _res_data;
                                if ((res == null ? void 0 : (_res_meta = res.meta) == null ? void 0 : _res_meta.code) === 200 && (res == null ? void 0 : (_res_data = res.data) == null ? void 0 : _res_data.length)) {
                                    return res.data;
                                }
                                return [];
                            }).catch(function() {
                                return [];
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取appkey 用来上报
   * @returns 接口原始返回 `{ meta, data: { appKey } }`；请求失败时为空串
   */ _proto.getAppKey = function getAppKey() {
        return _async_to_generator$9(function() {
            var _this__options_baseURL, _this__options, _this__options_token_deviceToken, _this__options_token;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (!(this._options.sdkType === 'custom')) return [
                            3,
                            2
                        ];
                        return [
                            4,
                            new Promise(function(resolve) {
                                resolve({
                                    meta: {
                                        code: 200,
                                        message: '操作成功',
                                        moreInfo: {}
                                    },
                                    data: {
                                        appKey: 'ezuikit-custom'
                                    }
                                });
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                    case 2:
                        if (!((_this__options = this._options) == null ? void 0 : (_this__options_baseURL = _this__options.baseURL) == null ? void 0 : _this__options_baseURL.includes('.ezvizlife.com'))) return [
                            3,
                            4
                        ];
                        return [
                            4,
                            new Promise(function(resolve) {
                                resolve({
                                    meta: {
                                        code: 200,
                                        message: 'success',
                                        moreInfo: {}
                                    },
                                    data: {
                                        appKey: 'ezuikit-overseas'
                                    }
                                });
                            })
                        ];
                    case 3:
                        // 海外没有 API.getAppKey 接口
                        return [
                            2,
                            _state.sent()
                        ];
                    case 4:
                        return [
                            4,
                            this.get(API.getAppKey + "?checkToken=" + (this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video)) + "&sn=" + this.urlInfo.deviceSerial + "&cno=" + this.urlInfo.channelNo, {
                                headers: null
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).catch(function() {
                                return '';
                            })
                        ];
                    case 5:
                        // prettier-ignore
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 获取指定设备的通道信息 https://open.ys7.com/help/1478
   * @returns 通道列表；失败时为 `[]`
   */ _proto.getDeviceList = function getDeviceList() {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token, token, deviceSerial;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        token = this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video);
                        deviceSerial = this.urlInfo.deviceSerial;
                        return [
                            4,
                            this.post("/api/lapp/device/camera/list?accessToken=" + token + "&deviceSerial=" + deviceSerial).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).then(function(res) {
                                if (+(res == null ? void 0 : res.code) === 200) {
                                    return res.data;
                                }
                                return [];
                            }).catch(function() {
                                return [];
                            })
                        ];
                    case 1:
                        // prettier-ignore
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 设置设备视频质量（清晰度）接口 https://open.ys7.com/help/2286
   * @param {string | number} videoLevel 设备视频清晰度等级 0-流畅 1-均衡 2-高清 3-超清 4-极清 5-3K 6-4K
   * @param {string=} clientLid 直播取流会话标识（无缝切换用，9.0.22 OPOOL-12269）。
   *   传入时服务端据此定位当前推流通道，在同一条流上完成切档（不断流）；
   *   不传则走旧逻辑（仅下发切档指令到设备），保持对老版本服务端与回放场景的兼容。
   * @param {number | string=} prevVideoLevel 切换前清晰度，用于计算 adaptive 方向（升/降/保持）
   * @returns 接口原始返回；videoLevel 小于 0 时不发请求，返回 `{}`
   */ _proto.setVideoLevel = function setVideoLevel(videoLevel, clientLid, prevVideoLevel) {
        return _async_to_generator$9(function() {
            var _this_deviceCapacity_this_getKeyName, _this__options_token_deviceToken, _this__options_token, _this__options_token_deviceToken1, _this__options_token1, data, adaptive;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (+videoLevel < 0) {
                            return [
                                2,
                                {}
                            ];
                        }
                        data = new FormData();
                        data.append('videoLevel', videoLevel + '');
                        // 9.0.22 (OPOOL-12269): 无缝清晰度切换 —— clientLid 非空时走 V2 命令，携带 adaptive + clientLid
                        // clientLid 为空走 V1 命令（旧路径），不含 adaptive / clientLid
                        // 双目设备不支持, 自动清晰度选项，不支持跨码流切换, 标准流不支持
                        if (clientLid && ((_this_deviceCapacity_this_getKeyName = this.deviceCapacity[this.getKeyName]) == null ? void 0 : _this_deviceCapacity_this_getKeyName.support_device_auto_video_level) === '1' && /^ezopen:\/\//i.test(this._url)) {
                            // adaptive 自适应调整方向 — -1 降档, 0 保持, 1 升档；无 prevVideoLevel 时以空串下发（兼容）
                            adaptive = prevVideoLevel != null ? +videoLevel > +prevVideoLevel ? '1' : +videoLevel < +prevVideoLevel ? '-1' : '0' : '';
                            data.append('adaptive', adaptive);
                            data.append('clientLid', clientLid);
                        }
                        if (this._options.sdkType === 'custom') {
                            data.append('accessToken', this._options.accessToken + '');
                            data.append('deviceSerial', this.urlInfo.deviceSerial + '');
                            data.append('localIndex', this.urlInfo.channelNo + '');
                        }
                        return [
                            4,
                            this.post(API.setVideoLevel + "?accessToken=" + (this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video)), {
                                headers: {
                                    accessToken: this._options.accessToken || ((_this__options_token1 = this._options.token) == null ? void 0 : (_this__options_token_deviceToken1 = _this__options_token1.deviceToken) == null ? void 0 : _this__options_token_deviceToken1.video)
                                },
                                body: data
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).then(function(res) {
                                return res;
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 查询设备云存储信息 https://open.ys7.com/help/1404
   * @returns 当前通道的云存储信息（接口 data 的第一项）；接口失败或无数据时为 `{}`
   */ _proto.getCloudInfo = function getCloudInfo() {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token, data;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        data = new FormData();
                        data.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video) || '');
                        data.append('deviceSerial', this.urlInfo.deviceSerial + '');
                        data.append('channelNo', this.urlInfo.channelNo + '');
                        return [
                            4,
                            this.post("" + API.getCloudInfo, {
                                headers: null,
                                body: data
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).then(function(res) {
                                // eslint-disable-next-line eqeqeq
                                if (+(res == null ? void 0 : res.code) === 200 || res.retcode == 0) {
                                    if (Array.isArray(res.data) && res.data.length > 0) {
                                        return res.data[0];
                                    }
                                }
                                return {};
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 获取云录制截图上传地址
   * @param fileName 截图文件名
   * @returns 接口原始返回 `{ meta, data }`
   */ _proto.getCloudUploadUrl = function getCloudUploadUrl(fileName) {
        return _async_to_generator$9(function() {
            var _this__options_token_httpToken, _this__options_token, query;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        query = "fileName=" + encodeURIComponent(fileName) + "&fileType=pic&expireDays=-1&urlExpireTime=1&bizType=ezuikit&accessToken=" + encodeURIComponent(this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_httpToken = _this__options_token.httpToken) == null ? void 0 : _this__options_token_httpToken.url) || '');
                        return [
                            4,
                            this.get(API.getCloudUploadUrl + "?" + query).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 获取服务备用地址接口
   *
   * 机房地址按设备通道缓存在 {@link streamAddressList}，12 小时过期；
   * 接口返回的机房集合与缓存不一致、或缓存已过期时，以接口结果为准。
   *
   * @returns `[地址个数, 接口原始 data, 归一化后的地址列表（主机房在第一个）]`；
   *   接口非 200 时**不给第三位**，调用方保持已有列表不动，避免一次接口抖动把备用地址清空
   */ _proto.getStreamAddressList = function getStreamAddressList() {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token, _res_meta, response, res, key, list, data, _ref, _list_, expire, remoteList, sortedDomains, isSame;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (this._options.sdkType === 'custom') {
                            // 定制版无备用机房：第三位给明确的空列表，与「接口失败、不给第三位」区分开
                            return [
                                2,
                                [
                                    0,
                                    {
                                        domain: '',
                                        port: 0,
                                        backups: []
                                    },
                                    []
                                ]
                            ];
                        }
                        return [
                            4,
                            this.get(API.getStreamAddressList, {
                                headers: {
                                    accessToken: this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video)
                                }
                            })
                        ];
                    case 1:
                        response = _state.sent();
                        return [
                            4,
                            response.json()
                        ];
                    case 2:
                        res = _state.sent();
                        if (+(res == null ? void 0 : (_res_meta = res.meta) == null ? void 0 : _res_meta.code) !== 200) return [
                            2,
                            [
                                0,
                                {}
                            ]
                        ];
                        key = this.getKeyName;
                        list = this.streamAddressList[key] || [];
                        data = res.data;
                        if (data) {
                            expire = Date.now() + 12 * 60 * 60 * 1000;
                            // 兼容海外返回的域名字段为 addr，国内为 domain
                            remoteList = [].concat([
                                data
                            ], Array.isArray(data.backups) ? data.backups : []).map(function(item) {
                                return {
                                    domain: item.domain || item.addr || '',
                                    port: item.port,
                                    expire: expire
                                };
                            });
                            sortedDomains = function sortedDomains(arr) {
                                return arr.map(function(item) {
                                    return item.domain;
                                }).sort().join(',');
                            };
                            isSame = sortedDomains(list) === sortedDomains(remoteList);
                            if (!isSame || ((_ref = (_list_ = list[0]) == null ? void 0 : _list_.expire) != null ? _ref : 0) <= Date.now()) {
                                list = remoteList;
                                this.streamAddressList[key] = list;
                            }
                        }
                        return [
                            2,
                            [
                                list.length,
                                data || {},
                                list
                            ]
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 获取播放地址接口（私有协议 ezopen 换 wss 取流地址）
   * @returns {string | Object} wss 取流地址；接口返回错误码时原样返回接口结果，请求失败返回空串
   * FIXME: 服务端接口有问题  预览 和 本地回放、 云存储 、云录制 同等条件下返回不一样， 海外和国内也是
   *
   */ _proto.getEzopenUrl = function getEzopenUrl(url) {
        return _async_to_generator$9(function() {
            var _this, _window_navigator, _window, _this__options, _this__options_token_deviceToken, _this__options_token, formData;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        _this = this;
                        if (url) this._url = url;
                        formData = new FormData();
                        formData.append('isFlv', 'false');
                        formData.append('userAgent', ((_window = window) == null ? void 0 : (_window_navigator = _window.navigator) == null ? void 0 : _window_navigator.userAgent) || '');
                        formData.append('isHttp', 'false');
                        formData.append('needStreamToken', ((_this__options = this._options) == null ? void 0 : _this__options.accessToken) ? '1' : '0');
                        formData.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video) || '');
                        formData.append('ezopen', url != null ? url : this._url);
                        // 扩展参数拼接
                        if (this._options.ezopenParams && Object.prototype.toString.call(this._options.ezopenParams) === '[object Object]') {
                            for(var key in this._options.ezopenParams){
                                formData.append(key, String(this._options.ezopenParams[key]));
                            }
                        }
                        return [
                            4,
                            this.post(API.ezopen, {
                                body: formData,
                                headers: {
                                    sdkVersion: '3.3.0-beta.4'
                                }
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).then(function(res) {
                                // eslint-disable-next-line eqeqeq
                                if (+(res == null ? void 0 : res.code) === 200 || res.retcode == 0) {
                                    var _this__options, _res_ext;
                                    /**
         * 海外响应结果
         * {
         *    code: "200"，
         *    data: {
         *        token: "dv.cc6ehfkp1leilpnkbnhzlcjm47mhen5ebbi8zv60-99u80uu5ah-0......",
         *        url:  "wss://vtmld.ezvizlife.com:20006/live?dev={序列号}&chn=1&stream=2"
         *    },
         *    msg: "Operation succeeded"
         * }
         *
         */ /**
         * 国内响应结果
         * {
         *    code: "200"，
         *    data: "wss://jdxzjsdecoder.ys7.com:20006/live?dev={序列号}&chn=1&stream=1",
         *    ext: { token: "dv.cc6ehfkp1leilpnkbnhzlcjm47mhen5ebbi8zv60-99u80uu5ah-0......" }
         *    msg: "Operation succeeded"
         * }
         *
         */ var baseUrl = '';
                                    var token = '';
                                    // 云录制场景判定:url 含 .cloud 且 busType=7(对齐 ezopen.js 中云录制识别规则)
                                    var isCloudRecord = _this._url.includes('.cloud') && _this._url.includes('.rec') && _this._url.includes('busType=7');
                                    // 小权限 token 选择:
                                    //   云录制取流 → streamToken.rec(回放取流token)
                                    //   其他场景(直播/本地回放/云存储)→ 维持原 streamToken[live|rec] 路径
                                    var streamToken = '';
                                    if (((_this__options = _this._options) == null ? void 0 : _this__options.token) && (res == null ? void 0 : res.data) && typeof res.data === 'string') {
                                        var _ref, _ref1;
                                        var _this__options_token_streamToken, _this__options_token, _this__options1, _this__options_token_streamToken1, _this__options_token1, _this__options2;
                                        // 海外的 data 是一个对象
                                        streamToken = isCloudRecord ? (_ref = (_this__options1 = _this._options) == null ? void 0 : (_this__options_token = _this__options1.token) == null ? void 0 : (_this__options_token_streamToken = _this__options_token.streamToken) == null ? void 0 : _this__options_token_streamToken.rec) != null ? _ref : '' : (_ref1 = (_this__options2 = _this._options) == null ? void 0 : (_this__options_token1 = _this__options2.token) == null ? void 0 : (_this__options_token_streamToken1 = _this__options_token1.streamToken) == null ? void 0 : _this__options_token_streamToken1[res.data.indexOf('live') > -1 || res.data.indexOf('cloud') > -1 ? 'live' : 'rec']) != null ? _ref1 : '';
                                    }
                                    // 若使用accessToken，则用接口返回的取流token取流，否则使用小权限token取流
                                    if ((_res_ext = res.ext) == null ? void 0 : _res_ext.token) {
                                        baseUrl += res.data;
                                        token = _this._options.accessToken ? res.ext.token : streamToken;
                                    } else if (res.data) {
                                        if (typeof res.data === 'string' && streamToken) {
                                            // 小权限token取流
                                            baseUrl += res.data;
                                            token = streamToken;
                                        } else {
                                            var _res_data;
                                            // 海外接口返回值，
                                            baseUrl += ((_res_data = res.data) == null ? void 0 : _res_data.url) || '';
                                            token = _this._options.accessToken ? res.data.token : streamToken;
                                        }
                                    }
                                    var type = _this._url.includes('live') ? 'live' : 'playback';
                                    // 9.0.14: 统一通过 urlBuilder 拼接系统参数 + 业务 wsParams (OPOOL-11457)
                                    //   - 系统参数白名单保护 ssn/auth/biz/cln/stream/devecdh 不被业务覆盖
                                    //   - key/value 自动 encodeURIComponent
                                    var systemParams = {
                                        ssn: token || '',
                                        auth: 1,
                                        cln: utilsTools.isRealMobile() ? '99' : '100'
                                    };
                                    if (type === 'live') {
                                        systemParams.biz = 4;
                                    }
                                    // ECDH 的 devecdh 由 Theme.getEzopenUrl 判定后追加
                                    return buildStreamUrl({
                                        baseUrl: baseUrl,
                                        systemParams: systemParams,
                                        userParams: _this._options.wsParams
                                    });
                                }
                                // 单独处理错误 处理token过期等错误
                                return res;
                            }).catch(function() {
                                return '';
                            })
                        ];
                    case 1:
                        // prettier-ignore
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 获取云录制片段接口 (云录制返回的时间不需要转时区) https://open.ys7.com/help/2043
   * @param {EzvizFetchCloudRecordRecParams} body 开始时间和结束时间 支持 时间字符串和时间戳 和 存储空间ID
   * ezopen://open.ys7.com/BC7799091/1.cloud.rec?begin=20250401000000&busType=7&spaceId=21536
   * @returns {Promise<EzvizFetchRecItem[]>}
   */ _proto.getCloudRecordTimes = function getCloudRecordTimes(body) {
        return _async_to_generator$9(function() {
            var _this, _this__options_token_deviceToken, _this__options_token, query, _this__options_token_deviceToken1, _this__options_token1, queryStr;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        _this = this;
                        query = {
                            startTime: body.begin ? utilsTools.DateTime.format(body.begin, 'YYYY-MM-DD hh:mm:ss') : undefined,
                            endTime: body.end ? utilsTools.DateTime.format(body.end, 'YYYY-MM-DD hh:mm:ss') : undefined,
                            spaceId: body.spaceId || undefined
                        };
                        if (this._options.sdkType === 'custom') {
                            query.accessToken = this._options.accessToken || ((_this__options_token1 = this._options.token) == null ? void 0 : (_this__options_token_deviceToken1 = _this__options_token1.deviceToken) == null ? void 0 : _this__options_token_deviceToken1.global);
                            query.deviceSerial = this.urlInfo.deviceSerial;
                            query.localIndex = this.urlInfo.channelNo;
                        }
                        queryStr = Object.keys(query).filter(function(key) {
                            return query[key] !== undefined && query[key] !== null;
                        }).map(function(key) {
                            return key + "=" + encodeURIComponent(query[key]);
                        }).join('&');
                        return [
                            4,
                            this.get(API.getCloudRecordTimes + ("?" + queryStr), {
                                headers: {
                                    accessToken: this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.global)
                                }
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).then(function(res) {
                                var _res_meta;
                                if (+(res == null ? void 0 : (_res_meta = res.meta) == null ? void 0 : _res_meta.code) === 200) {
                                    // 云录制返回的时间字符串（YYYYMMDDhhmmss） 不需要转时区，换算成秒级时间戳
                                    var records = res.data || [];
                                    var mergeList = mergeTimes(records.map(function(item) {
                                        item.endTime = parseInt(utilsTools.DateTime.toDate(item.stopTime).getTime() / 1000 + '', 10);
                                        item.startTime = parseInt(utilsTools.DateTime.toDate(item.startTime).getTime() / 1000 + '', 10);
                                        item.busType = 7;
                                        item.iStorageVersion = item.istorageVersion;
                                        return item;
                                    }));
                                    return _this._clampTimes(mergeList, _this._toSeconds(utilsTools.DateTime.format(body.begin, 'YYYY-MM-DD hh:mm:ss')), _this._toSeconds(utilsTools.DateTime.format(body.end, 'YYYY-MM-DD hh:mm:ss')));
                                }
                                return [];
                            }).catch(function() {
                                return [];
                            })
                        ];
                    case 1:
                        // prettier-ignore
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 获取云存储片段接口 (已处理时区问题) https://open.ys7.com/help/1422
   * ezopen://open.ys7.com/BD3664803/1.cloud.rec?begin=20250430050000
   * @param {EzvizFetchCloudRecParams} body 开始时间和结束时间 支持 时间字符串和时间戳
   * @returns {Promise<EzvizFetchRecItem[]>} (已处理时区问题)
   */ _proto.getCloudTimes = function getCloudTimes(body) {
        return _async_to_generator$9(function() {
            var recType;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        // url 不是云存储地址时按本地录像查
                        recType = !!body.url && !body.url.includes('.cloud') ? '2' : '1';
                        return [
                            4,
                            this._getVideoByTime(recType, body)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 获取查询设备本地录像 (开始结束时间必须在同一天, 有时区问题) https://open.ys7.com/help/3922
   * @param {EzvizFetchLocalRecParams | EzvizFetchCloudRecParams} params 开始时间和结束时间 支持 时间字符串和时间戳
   * @returns {EzvizFetchRecItem[]} (已处理时区问题)
   */ _proto.getLocalRecTimes = function getLocalRecTimes(params) {
        return _async_to_generator$9(function() {
            var _this, startTime, endTime, getLocalVideoUnifyQueryHttp, list;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        _this = this;
                        if (!(this._options.sdkType === 'custom')) return [
                            3,
                            2
                        ];
                        return [
                            4,
                            this._getVideoByTime('2', params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                    case 2:
                        startTime = this._toSeconds(params.begin);
                        endTime = this._toSeconds(params.end);
                        getLocalVideoUnifyQueryHttp = function getLocalVideoUnifyQueryHttp1(query) {
                            return _async_to_generator$9(function() {
                                var _this_deviceCapacity_this_getKeyName, list, path, _this__options_token_deviceToken, _this__options_token, _data_meta, _data_data_records, _data_data, _data_data1, data, _data_data2, _;
                                return _ts_generator$9(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            list = [];
                                            path = API.getLocalRecTimes + "?startTime=" + query.startTime + "&endTime=" + query.endTime + "&pageSize=" + (query.pageSize || 200);
                                            if (((_this_deviceCapacity_this_getKeyName = this.deviceCapacity[this.getKeyName]) == null ? void 0 : _this_deviceCapacity_this_getKeyName.support_record_stream_type) + '' === '1' && params.streamType) {
                                                path = path + "&streamType=" + (query.streamType || 1);
                                            }
                                            [
                                                'recordType',
                                                'isQueryByNvr'
                                            ].forEach(function(key) {
                                                if (!(params[key] === undefined || params[key] === null)) path = path + "&" + key + "=" + params[key];
                                            });
                                            _state.label = 1;
                                        case 1:
                                            _state.trys.push([
                                                1,
                                                5,
                                                ,
                                                6
                                            ]);
                                            return [
                                                4,
                                                this.get(path, {
                                                    headers: {
                                                        accessToken: this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video),
                                                        deviceSerial: this.urlInfo.deviceSerial
                                                    }
                                                }).then(function(res) {
                                                    return _async_to_generator$9(function() {
                                                        return _ts_generator$9(this, function(_state) {
                                                            switch(_state.label){
                                                                case 0:
                                                                    return [
                                                                        4,
                                                                        res.json()
                                                                    ];
                                                                case 1:
                                                                    return [
                                                                        2,
                                                                        _state.sent()
                                                                    ];
                                                            }
                                                        });
                                                    })();
                                                })
                                            ];
                                        case 2:
                                            data = _state.sent();
                                            if (+(data == null ? void 0 : (_data_meta = data.meta) == null ? void 0 : _data_meta.code) !== 200) {
                                                return [
                                                    2,
                                                    list
                                                ];
                                            }
                                            if (data == null ? void 0 : (_data_data = data.data) == null ? void 0 : (_data_data_records = _data_data.records) == null ? void 0 : _data_data_records.length) list = list.concat(data.data.records || []);
                                            if (!(data == null ? void 0 : (_data_data1 = data.data) == null ? void 0 : _data_data1.hasMore)) return [
                                                3,
                                                4
                                            ];
                                            _ = list.concat;
                                            return [
                                                4,
                                                getLocalVideoUnifyQueryHttp(_extends$t({}, query, {
                                                    startTime: data == null ? void 0 : (_data_data2 = data.data) == null ? void 0 : _data_data2.nextFileTime
                                                }))
                                            ];
                                        case 3:
                                            list = _.apply(list, [
                                                _state.sent()
                                            ]);
                                            _state.label = 4;
                                        case 4:
                                            return [
                                                3,
                                                6
                                            ];
                                        case 5:
                                            _state.sent();
                                            return [
                                                3,
                                                6
                                            ];
                                        case 6:
                                            return [
                                                2,
                                                list
                                            ];
                                    }
                                });
                            }).call(_this);
                        };
                        return [
                            4,
                            getLocalVideoUnifyQueryHttp(_extends$t({}, params, {
                                startTime: startTime,
                                endTime: endTime
                            }))
                        ];
                    case 3:
                        list = _state.sent() || [];
                        // 片段会跨天，裁剪到查询区间
                        return [
                            2,
                            this._clampTimes(mergeTimes(list, this.timeZone), startTime, endTime)
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 查询默认语音列表
   * @link https://open.ys7.com/help/1247
   * @param {Object} params 查询参数
   * @param {string} params.voiceName 模糊匹配语音名称（可选）
   * @param {number} params.pageStart 分页起始页，从0开始（可选）
   * @param {number} params.pageSize 分页大小，默认为10，最大为50（可选）
   * @returns `{ data, page }`；非 base 版本或接口失败时为空列表
   */ _proto.queryVoiceList = function queryVoiceList() {
        return _async_to_generator$9(function(params) {
            var _this__options_token_httpToken, _this__options_token, empty, data;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (params === void 0) params = {};
                        empty = {
                            data: [],
                            page: {
                                total: 0,
                                size: 10,
                                page: 0
                            }
                        };
                        if (this._options.sdkType !== 'base') {
                            return [
                                2,
                                empty
                            ];
                        }
                        data = new FormData();
                        // voice/query 属于「非设备类」接口，小权限 token 必须使用非设备类 token（httpToken.url），
                        // 不能用设备类 deviceToken.video，否则小权限模式下会返回 10031「子账户或萤石用户没有权限」。
                        data.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_httpToken = _this__options_token.httpToken) == null ? void 0 : _this__options_token_httpToken.url) || '');
                        if (params.voiceName) data.append('voiceName', params.voiceName);
                        if (params.pageStart !== undefined) data.append('pageStart', params.pageStart + '');
                        if (params.pageSize !== undefined) data.append('pageSize', params.pageSize + '');
                        return [
                            4,
                            this.post(API.queryVoiceList, {
                                body: data,
                                headers: null
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).then(function(res) {
                                if (+res.code === 200) {
                                    return {
                                        data: res.data || [],
                                        page: res.page || empty.page
                                    };
                                }
                                return empty;
                            }).catch(function() {
                                return empty;
                            })
                        ];
                    case 1:
                        // prettier-ignore
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * @description 临时语音下发（一次性自定义语音下发到设备，不保存到语音列表）
   * @link https://open.ys7.com/help/1252
   * @param {File | Blob} voiceFile 语音文件，支持wav、mp3、aac格式，最大20M，最长60s
   * @param {number} channelNo 通道号，默认取播放地址里的通道号（可选）
   * @returns 接口原始返回 `{ code, msg }`；非 base 版本为 `{}`，请求失败为 `{ code: '500', msg, error }`
   * @description 需要设备支持能力集 support_talk=1或3
   */ _proto.sendVoiceOnce = function sendVoiceOnce(voiceFile, channelNo) {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token, file, data;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (this._options.sdkType !== 'base') {
                            return [
                                2,
                                {}
                            ];
                        }
                        if (_instanceof$1(voiceFile, File)) {
                            // 如果已经是 File 对象，确保是 WAV 格式
                            file = voiceFile.name.endsWith('.wav') ? voiceFile : new File([
                                voiceFile
                            ], "voice_" + Date.now() + ".wav", {
                                type: 'audio/wav'
                            });
                        } else if (_instanceof$1(voiceFile, Blob)) {
                            // Blob 转换为 WAV 格式的 File 对象
                            file = new File([
                                voiceFile
                            ], "voice_" + Date.now() + ".wav", {
                                type: 'audio/wav'
                            });
                        } else {
                            throw new Error('voiceFile must be a File or Blob object');
                        }
                        data = new FormData();
                        data.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video) || '');
                        data.append('voiceFile', file);
                        data.append('deviceSerial', this.urlInfo.deviceSerial);
                        data.append('channelNo', (channelNo != null ? channelNo : this.urlInfo.channelNo) + '');
                        return [
                            4,
                            this.post(API.sendVoiceOnce, {
                                body: data,
                                headers: null
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).catch(function(error) {
                                return {
                                    code: '500',
                                    msg: '临时语音下发失败',
                                    error: error
                                };
                            })
                        ];
                    case 1:
                        // prettier-ignore
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 语音文件下发（指定设备播放已上传的语音文件）
   * @link https://open.ys7.com/help/1253
   * @param {string} fileUrl 下载音频文件的url（从查询接口返回的url）
   * @param {number} channelNo 通道号，默认取播放地址里的通道号（可选）
   * @returns 接口原始返回 `{ code, msg }`；非 base 版本为 `{}`，请求失败为 `{ code: '500', msg, error }`
   * @description 需要设备支持能力集 support_talk=1或3
   */ _proto.sendVoice = function sendVoice(fileUrl, channelNo) {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token, data;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (this._options.sdkType !== 'base') {
                            return [
                                2,
                                {}
                            ];
                        }
                        data = new FormData();
                        data.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video) || '');
                        data.append('deviceSerial', this.urlInfo.deviceSerial);
                        data.append('channelNo', (channelNo != null ? channelNo : this.urlInfo.channelNo) + '');
                        data.append('fileUrl', fileUrl);
                        return [
                            4,
                            this.post(API.sendVoice, {
                                body: data,
                                headers: null
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }).catch(function(error) {
                                return {
                                    code: '500',
                                    msg: '语音文件下发失败',
                                    error: error
                                };
                            })
                        ];
                    case 1:
                        // prettier-ignore
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 按设备获取告警消息列表 https://open.ys7.com/help/987
   * @param params.startTime 告警查询开始时间（毫秒时间戳），默认今日0点
   * @param params.endTime 告警查询结束时间（毫秒时间戳），默认当前时间
   * @param params.pageStart 分页起始页，从0开始
   * @param params.pageSize 分页大小，默认20，最大50
   * @param params.status 告警状态：2-所有，1-已读，0-未读，默认2
   * @param params.alarmType 告警类型，默认-1（全部）
   * @returns `{ data, page }`；非 base 版本为空列表；接口非 200 时 reject 接口原始结果
   */ _proto.getAlarmList = function getAlarmList() {
        return _async_to_generator$9(function(params) {
            var _params_status, _params_alarmType, _this__options_token_deviceToken, _this__options_token, data, response, res;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (params === void 0) params = {};
                        if (this._options.sdkType !== 'base') {
                            return [
                                2,
                                {
                                    data: [],
                                    page: {
                                        total: 0,
                                        size: 20,
                                        page: 0
                                    }
                                }
                            ];
                        }
                        data = new FormData();
                        data.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video) || '');
                        data.append('deviceSerial', this.urlInfo.deviceSerial);
                        if (params.startTime !== undefined) data.append('startTime', params.startTime + '');
                        if (params.endTime !== undefined) data.append('endTime', params.endTime + '');
                        if (params.pageStart !== undefined) data.append('pageStart', params.pageStart + '');
                        if (params.pageSize !== undefined) data.append('pageSize', (params.pageSize || 20) + '');
                        data.append('status', ((_params_status = params.status) != null ? _params_status : 2) + '');
                        data.append('alarmType', ((_params_alarmType = params.alarmType) != null ? _params_alarmType : -1) + '');
                        return [
                            4,
                            this.post(API.getAlarmList, {
                                body: data,
                                headers: null
                            })
                        ];
                    case 1:
                        response = _state.sent();
                        return [
                            4,
                            response.json()
                        ];
                    case 2:
                        res = _state.sent();
                        if (+res.code === 200) {
                            return [
                                2,
                                {
                                    data: res.data || [],
                                    page: res.page || {
                                        total: 0,
                                        size: 20,
                                        page: 0
                                    }
                                }
                            ];
                        }
                        // eslint-disable-next-line @typescript-eslint/no-throw-literal
                        throw res;
                }
            });
        }).apply(this, arguments);
    };
    /**
   * @description 即时云抓拍(设备抓拍图片,支持生命周期) https://open.ys7.com/help/5235
   * 接口依据:《云抓拍接口.md》 POST /api/service/open/capture/device/capture (form)
   * @param params.resultSpaceId 抓图业务存储空间 id(由空间列表查询接口获取,必填)
   * @param params.quality 视频清晰度:0-流畅,1-高清(720P),2-FCIF,3-1080P,4-400w(可选)
   * @param params.channelNo 通道号,默认取播放地址里的通道号
   * @returns 接口原始返回 `{ meta, data: { picUrl, fileNodeId } }`
   */ _proto.captureSave = function captureSave(params) {
        return _async_to_generator$9(function() {
            var _params_channelNo, _this__options_token_deviceToken, _this__options_token, _this__options_token_deviceToken1, _this__options_token1, data;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        data = new FormData();
                        data.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video) || '');
                        data.append('deviceSerial', this.urlInfo.deviceSerial);
                        data.append('channelNo', ((_params_channelNo = params.channelNo) != null ? _params_channelNo : this.urlInfo.channelNo) + '');
                        data.append('resultSpaceId', params.resultSpaceId + '');
                        if (typeof params.quality !== 'undefined' && params.quality !== '') data.append('quality', params.quality + '');
                        return [
                            4,
                            this.post(API.captureSave, {
                                headers: {
                                    accessToken: this._options.accessToken || ((_this__options_token1 = this._options.token) == null ? void 0 : (_this__options_token_deviceToken1 = _this__options_token1.deviceToken) == null ? void 0 : _this__options_token_deviceToken1.video)
                                },
                                body: data
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            })
                        ];
                    case 1:
                        // accessToken 放 headers(随 _fetch 带默认头 clientType/deviceSerial/localIndex),避免跨域问题
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 创建抓图任务(批量/定时抓拍计划),返回 taskId https://open.ys7.com/help/1390
   * 接口依据:《创建云抓拍计划接口.md》 POST /api/service/cloudrecord/pic/capture/task
   * header:accessToken/deviceSerial/localIndex;body:application/x-www-form-urlencoded
   * @param params.resultSpaceId 云抓拍业务空间 id(由空间列表查询接口获取,必填)
   * @param params.captureType 抓图模式:1 按时间点 / 2 按时间间隔(必填)
   * @param params.captureInterval 时间间隔(秒),captureType=2 必填
   * @param params.timingPoints 时间点列表 yyyyMMddHHmmss,英文逗号分隔,captureType=1 必填
   * @param params.startTime 开始时间 yyyyMMddHHmmss,captureType=2 必填
   * @param params.endTime 结束时间 yyyyMMddHHmmss,captureType=2 必填
   * @param params.frameSwitch 抽帧补偿开关,默认 false
   * @param params.filePrefix 文件 id 前缀
   * @param params.validateCode 视频解密密钥(加密设备必填)
   * @returns 接口原始返回 `{ meta, data: { taskId } }`
   */ _proto.createCaptureTask = function createCaptureTask(params) {
        return _async_to_generator$9(function() {
            var _this__options_token_deviceToken, _this__options_token, data;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        data = new FormData();
                        data.append('resultSpaceId', params.resultSpaceId + '');
                        data.append('captureType', params.captureType + '');
                        if (params.validateCode) data.append('validateCode', params.validateCode);
                        if (params.timingPoints) data.append('timingPoints', params.timingPoints);
                        if (typeof params.captureInterval === 'number') data.append('captureInterval', params.captureInterval + '');
                        if (params.startTime) data.append('startTime', params.startTime);
                        if (params.endTime) data.append('endTime', params.endTime);
                        if (typeof params.frameSwitch === 'boolean') data.append('frameSwitch', params.frameSwitch + '');
                        if (params.filePrefix) data.append('filePrefix', params.filePrefix);
                        return [
                            4,
                            this.post(API.createCaptureTask, {
                                headers: {
                                    accessToken: this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video),
                                    deviceSerial: this.urlInfo.deviceSerial,
                                    localIndex: this.urlInfo.channelNo
                                },
                                body: data
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 查询存储空间列表(默认查询云抓拍 cloudCapture 空间),用于获取 resultSpaceId https://open.ys7.com/help/5230
   * 接口依据:《查询空间列表.md》 GET /api/service/open/storage/engine/space/listById
   * header:accessToken;query:startTime/endTime(必填,30天内)/lastSpaceId/pageSize/bizTypeList
   * @param params.startTime 查询开始时间 yyyy-MM-dd HH:mm:ss,默认近 30 天
   * @param params.endTime 查询结束时间 yyyy-MM-dd HH:mm:ss,默认当前时间
   * @param params.lastSpaceId 上一页最后空间 id,用于翻页
   * @param params.pageSize 分页大小,默认 10,范围 1-50
   * @param params.bizTypeList 存储空间类型,默认 cloudCapture
   * @returns 接口原始返回 `{ meta, data: { result, lastId, pageSize, hasNext } }`
   */ _proto.getSpaceList = function getSpaceList() {
        return _async_to_generator$9(function(params) {
            var _this__options_token_deviceToken, _this__options_token, fmt, now, query, queryStr;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (params === void 0) params = {};
                        fmt = function fmt(d) {
                            var p = function p(n) {
                                return n < 10 ? '0' + n : '' + n;
                            };
                            return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
                        };
                        now = new Date();
                        query = {
                            startTime: params.startTime || fmt(new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000)),
                            endTime: params.endTime || fmt(now),
                            pageSize: (typeof params.pageSize === 'number' ? params.pageSize : 10) + '',
                            bizTypeList: params.bizTypeList || 'cloudCapture'
                        };
                        if (typeof params.lastSpaceId !== 'undefined' && params.lastSpaceId !== '') query.lastSpaceId = params.lastSpaceId + '';
                        queryStr = Object.keys(query).map(function(k) {
                            return k + "=" + encodeURIComponent(query[k]);
                        }).join('&');
                        return [
                            4,
                            this.get(API.getSpaceList + "?" + queryStr, {
                                headers: {
                                    accessToken: this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video)
                                }
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            })
                        ];
                    case 1:
                        // accessToken 放 headers(随 _fetch 带默认头),避免跨域问题
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * 获取播放地址 https://open.ys7.com/help/1414
   * @remarks
   * 所有参数均可选，不传时默认取自当前播放地址 / 播放器配置，默认生成标准流 LL-HLS（protocol=5）地址
   *
   * @warning 每次生成的地址实效不做变更，即第一次传入的地址是时效是多久， 新生成的地址也是一样的时效（不过是从当前时间开始计算）
   *
   * @param params 请求参数，见 {@link EzvizFetchAddressParams}
   * @returns 接口原始返回 `{ code, msg, data: { id, url, expireTime } }`；响应体解析失败时返回 undefined
   * @throws 请求失败（非 2xx）时抛错
   * @example
   * ```typescript
   * const res = await services.getAddress({ begin: '20260804000000', end: '20260804235959', playbackSpeed: 2 });
   * ```
   */ _proto.getAddress = function getAddress() {
        return _async_to_generator$9(function(params) {
            var _ref, _params_begin, _ref1, _params_end, _params_type, _params_expireTime, _params_mute, _ref2, _params_accessToken, _params_deviceSerial, _params_channelNo, _params_protocol, _params_code, _params_quality, _params_supportH265, _this__options_token_deviceToken, _this__options_token, urlInfo, searchParams, begin, end, type, expireTime, mute, body, formdata, response;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (params === void 0) params = {};
                        urlInfo = this.urlInfo;
                        // 统一转成字符串，方便下面判断和拼接
                        searchParams = {};
                        Object.entries(urlInfo.searchParams || {}).forEach(function(param) {
                            var key = param[0], value = param[1];
                            searchParams[key] = value == null ? undefined : String(value);
                        });
                        begin = String((_ref = (_params_begin = params.begin) != null ? _params_begin : searchParams.begin) != null ? _ref : '').replace(/T|Z/gi, '');
                        end = String((_ref1 = (_params_end = params.end) != null ? _params_end : searchParams.end) != null ? _ref1 : '').replace(/T|Z/gi, '');
                        // 地址的类型，1-预览，2-本地录像回放，3-云存储录像回放；回放地址未标注 rec 时按本地录像
                        type = (_params_type = params.type) != null ? _params_type : urlInfo.type === 'live' ? '1' : searchParams.rec === 'cloud' ? '3' : '2';
                        // 过期时长（秒）：未显式传入时按当前播放地址的 expire（秒级时间戳）计算剩余时长
                        expireTime = (_params_expireTime = params.expireTime) != null ? _params_expireTime : searchParams.expire ? Math.floor((+searchParams.expire * 1000 - Date.now()) / 1000) : undefined;
                        mute = (_params_mute = params.mute) != null ? _params_mute : [
                            '0',
                            '1'
                        ].includes(searchParams.mute || '') ? searchParams.mute : undefined;
                        body = {
                            accessToken: (_ref2 = (_params_accessToken = params.accessToken) != null ? _params_accessToken : this._options.accessToken) != null ? _ref2 : (_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video,
                            deviceSerial: (_params_deviceSerial = params.deviceSerial) != null ? _params_deviceSerial : urlInfo.deviceSerial,
                            channelNo: (_params_channelNo = params.channelNo) != null ? _params_channelNo : urlInfo.channelNo || 1,
                            type: type,
                            protocol: (_params_protocol = params.protocol) != null ? _params_protocol : 5,
                            code: (_params_code = params.code) != null ? _params_code : searchParams.code,
                            expireTime: expireTime,
                            quality: ((_params_quality = params.quality) != null ? _params_quality : urlInfo.streamTypeIn) || '1',
                            startTime: begin ? utilsTools.DateTime.format(begin, 'yyyy-MM-dd HH:mm:ss') : undefined,
                            stopTime: end ? utilsTools.DateTime.format(end, 'yyyy-MM-dd HH:mm:ss') : undefined,
                            supportH265: (_params_supportH265 = params.supportH265) != null ? _params_supportH265 : 1,
                            playbackSpeed: params.playbackSpeed === 1 ? undefined : params.playbackSpeed,
                            mute: mute,
                            gbchannel: params.gbchannel
                        };
                        formdata = new FormData();
                        Object.entries(body).forEach(function(param) {
                            var key = param[0], value = param[1];
                            if (value !== undefined && value !== null && value !== '') formdata.append(key, String(value));
                        });
                        // accessToken 为空也要传，保持与之前一致
                        if (!formdata.has('accessToken')) formdata.append('accessToken', '');
                        return [
                            4,
                            this.post(API.getAddress, {
                                body: formdata,
                                headers: null
                            })
                        ];
                    case 1:
                        response = _state.sent();
                        if (!response.ok) {
                            throw new Error("Failed to fetch address: " + response.status + " " + response.statusText);
                        }
                        _state.label = 2;
                    case 2:
                        _state.trys.push([
                            2,
                            4,
                            ,
                            5
                        ]);
                        return [
                            4,
                            response.json()
                        ];
                    case 3:
                        return [
                            2,
                            _state.sent()
                        ];
                    case 4:
                        _state.sent();
                        return [
                            2,
                            undefined
                        ];
                    case 5:
                        return [
                            2
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * 获取 CDN 加速直播地址（地址有效期为当天 00:00:00 - 23:59:59）
   * @param params 请求参数，见 {@link EzvizFetchCDNAddressParams}
   * @returns 接口原始返回 `{ meta, data: { cdnUrl } }`
   * @since 3.2.0
   */ _proto.getCDNLiveAddress = function getCDNLiveAddress(params) {
        return _async_to_generator$9(function() {
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            this._getCDNAddress(API.getCDNLiveAddress, params, {
                                quality: params.quality
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取 CDN 加速回放地址（地址有效期为当天 00:00:00 - 23:59:59）
   * @param params 请求参数，见 {@link EzvizFetchCDNRecordAddressParams}
   * @returns 接口原始返回 `{ meta, data: { cdnUrl } }`
   * @since 3.2.0
   */ _proto.getCDNRecordAddress = function getCDNRecordAddress(params) {
        return _async_to_generator$9(function() {
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            this._getCDNAddress(API.getCDNRecordAddress, params, {
                                recordStartTime: utilsTools.DateTime.format(params.begin, 'yyyy-MM-dd HH:mm:ss'),
                                recordEndTime: utilsTools.DateTime.format(params.end, 'yyyy-MM-dd HH:mm:ss'),
                                quality: params.quality,
                                type: params.type || 1
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 查询直播间断流信息（仅萤石直播间地址，地址里的 `sid` 即直播间流 ID）
   * @param streamId 直播间流 ID
   * @returns 接口原始返回 `{ meta, data: { intrCode } }`，`intrCode` 可作为多语言 key 取中断原因文案
   * @since 3.2.0
   */ _proto.getStreamInterruptInfo = function getStreamInterruptInfo(streamId) {
        return _async_to_generator$9(function() {
            var formdata;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        formdata = new FormData();
                        formdata.append('streamId', streamId + '');
                        return [
                            4,
                            this.post(API.getStreamInterruptInfo, {
                                body: formdata,
                                headers: null
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    // ------------------------------------------------------------------------------------------------------------
    //  内部工具
    // ------------------------------------------------------------------------------------------------------------
    /** CDN 加速地址的公共请求：有效期固定为当天，播放协议固定为 2 */ _proto._getCDNAddress = function _getCDNAddress(path, params, body) {
        return _async_to_generator$9(function() {
            var today, formdata;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        today = utilsTools.DateTime.format(new Date(), 'yyyy-MM-dd');
                        formdata = new FormData();
                        formdata.append('startTime', "" + today + " 00:00:00");
                        formdata.append('endTime', "" + today + " 23:59:59");
                        formdata.append('playProtocol', '2');
                        formdata.append('streamName', params.streamName || uuid().replace(/-/g, ''));
                        formdata.append('supportH265', '1');
                        formdata.append('appName', params.appName);
                        Object.entries(body).forEach(function(param) {
                            var key = param[0], value = param[1];
                            if (value !== undefined && value !== null && value !== '') formdata.append(key, String(value));
                        });
                        return [
                            4,
                            this.post(path, {
                                body: formdata
                            }).then(function(response) {
                                return _async_to_generator$9(function() {
                                    return _ts_generator$9(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    response.json()
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            })
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /** 时间字符串 / 时间戳 转秒级时间戳 */ _proto._toSeconds = function _toSeconds(time) {
        return parseInt(utilsTools.DateTime.toDate(time + '').getTime() / 1000 + '', 10);
    };
    /** 把首尾片段裁剪到查询区间内（片段会跨天） */ _proto._clampTimes = function _clampTimes(list, startTime, endTime) {
        if (list.length > 0) {
            if (list[0].startTime < startTime) list[0].startTime = startTime;
            if (list[list.length - 1].endTime > endTime) list[list.length - 1].endTime = endTime;
        }
        return list;
    };
    /**
   * 按时间查询录像片段（/api/lapp/video/by/time），自动翻页，已处理时区
   * @param recType 1-云存储，2-本地录像
   */ _proto._getVideoByTime = function _getVideoByTime(recType, params) {
        return _async_to_generator$9(function() {
            var _this, _this__options_token_deviceToken, _this__options_token, data, list, fetchPage;
            return _ts_generator$9(this, function(_state) {
                switch(_state.label){
                    case 0:
                        _this = this;
                        data = new FormData();
                        data.append('recType', recType);
                        data.append('version', '2.0');
                        data.append('deviceSerial', this.urlInfo.deviceSerial);
                        data.append('channelNo', this.urlInfo.channelNo + '');
                        data.append('accessToken', this._options.accessToken || ((_this__options_token = this._options.token) == null ? void 0 : (_this__options_token_deviceToken = _this__options_token.deviceToken) == null ? void 0 : _this__options_token_deviceToken.video) || '');
                        if (params.begin) data.append('startTime', utilsTools.DateTime.toDate(params.begin + '').getTime() + ''); // 毫秒
                        if (params.end) data.append('endTime', utilsTools.DateTime.toDate(params.end + '').getTime() + ''); // 毫秒
                        list = [];
                        fetchPage = function fetchPage1() {
                            return _async_to_generator$9(function() {
                                var response, res, _res_data, _res_data1, _res_data2, files;
                                return _ts_generator$9(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            _state.trys.push([
                                                0,
                                                5,
                                                ,
                                                6
                                            ]);
                                            return [
                                                4,
                                                this.post(API.getCloudTimes, {
                                                    headers: null,
                                                    body: data
                                                })
                                            ];
                                        case 1:
                                            response = _state.sent();
                                            return [
                                                4,
                                                response.json()
                                            ];
                                        case 2:
                                            res = _state.sent();
                                            if (!(+res.code === 200 && res.data)) return [
                                                3,
                                                4
                                            ];
                                            // WARN：海外接口直接返回数组
                                            files = Array.isArray(res.data) ? res.data : ((_res_data = res.data) == null ? void 0 : _res_data.files) || [];
                                            list = list.concat(files);
                                            if (!(!((_res_data1 = res.data) == null ? void 0 : _res_data1.isAll) && ((_res_data2 = res.data) == null ? void 0 : _res_data2.nextFileTime))) return [
                                                3,
                                                4
                                            ];
                                            data.set('startTime', String(res.data.nextFileTime));
                                            return [
                                                4,
                                                fetchPage()
                                            ];
                                        case 3:
                                            _state.sent();
                                            _state.label = 4;
                                        case 4:
                                            return [
                                                3,
                                                6
                                            ];
                                        case 5:
                                            _state.sent();
                                            return [
                                                3,
                                                6
                                            ];
                                        case 6:
                                            return [
                                                2
                                            ];
                                    }
                                });
                            }).call(_this);
                        };
                        return [
                            4,
                            fetchPage()
                        ];
                    case 1:
                        _state.sent();
                        // 接口返回毫秒，换算成秒
                        list = list.map(function(item) {
                            return _extends$t({}, item, {
                                endTime: parseInt(item.endTime / 1000 + '', 10),
                                startTime: parseInt(item.startTime / 1000 + '', 10)
                            });
                        });
                        return [
                            2,
                            this._clampTimes(mergeTimes(list, this.timeZone), this._toSeconds(params.begin), this._toSeconds(params.end))
                        ];
                }
            });
        }).call(this);
    };
    //
    _proto.abortAll = function abortAll() {
        if (this._controllers.length) {
            this._controllers.forEach(function(controller) {
                controller.abort('abort fetch');
            });
            this._controllers = [];
        }
    };
    _proto.destroy = function destroy() {
        this.abortAll();
        this._templateAbortController = null;
        this._capacityPromises.clear();
        this.deviceCapacity = {};
        this.deviceInfo = {};
        this.videoLevelList = {};
        this.streamAddressList = {};
    };
    _create_class$7(Services, [
        {
            key: "url",
            get: /** 当前播放地址（外部可读，不可直接写） */ function get() {
                return this._url;
            },
            set: function set(url) {
                this._url = url;
            }
        },
        {
            key: "urlInfo",
            get: function get() {
                return utilsTools.isEzvizUrl(this._url) ? utilsTools.parseEzopenUrl(this._url) : {};
            }
        },
        {
            key: "timeZone",
            get: /** 时区偏移（小时），优先读取播放地址的 timeZone 参数，其次是配置项 timeZone；中国以外的地区设备才有 */ function get() {
                var _ref, _ref1;
                var _this_urlInfo_searchParams;
                return +((_ref = (_ref1 = (_this_urlInfo_searchParams = this.urlInfo.searchParams) == null ? void 0 : _this_urlInfo_searchParams.timeZone) != null ? _ref1 : this._options.timeZone) != null ? _ref : 0) || 0;
            }
        },
        {
            key: "getKeyName",
            get: function get() {
                return this.urlInfo.deviceSerial + "_" + this.urlInfo.channelNo;
            }
        }
    ]);
    return Services;
}();

/**
 * 事件监听
 * @param theme - Theme
 */ function _themeEventemitter(theme) {
    // prettier-ignore
    theme == null ? void 0 : theme.on(EVENTS.audioCodecUnsupported, function(flag) {
        var _theme_controls;
        if ((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.volumeControl) {
            theme.controls.volumeControl.emit(EVENTS.audioCodecUnsupported, flag);
        }
    });
    // 处理信息提示 duration 单位秒
    theme == null ? void 0 : theme.on(EVENTS.message, function(message, type, duration) {
        if (/error$/gi.test(type) && [
            'ptzError',
            'talkError',
            'themeError',
            '3DZoomError'
        ].includes(type)) {
            var _theme_messageControl;
            (_theme_messageControl = theme.messageControl) == null ? void 0 : _theme_messageControl.toastError(message, duration);
        } else if (/error$/gi.test(type)) {
            var _theme_messageControl1;
            if ((duration || 0) === 0) {
                theme.playing = false;
            }
            (_theme_messageControl1 = theme.messageControl) == null ? void 0 : _theme_messageControl1.error(message, duration);
        } else if (type === 'warn') {
            var _theme_messageControl2;
            (_theme_messageControl2 = theme.messageControl) == null ? void 0 : _theme_messageControl2.warn(message, duration);
        } else if (type === 'info') {
            var _theme_messageControl3;
            (_theme_messageControl3 = theme.messageControl) == null ? void 0 : _theme_messageControl3.info(message, duration);
        }
    });
    theme == null ? void 0 : theme.on(EVENTS.audioInfo, function(info) {
        var _theme_controls;
        // audioFormatName 是私有流的字段
        if ((theme == null ? void 0 : (_theme_controls = theme.controls) == null ? void 0 : _theme_controls.volumeControl) && (info.audioFormatName || info.encType)) {
            theme.controls.volumeControl.disabled = false;
        }
    });
    theme == null ? void 0 : theme.on(EVENTS.videoInfo, function(info) {
        // 排除流信息回调触发的事件
        if (info) {
            var // rerender 画面
            _theme_contentControl_emit, _theme_contentControl;
            (_theme_contentControl = theme.contentControl) == null ? void 0 : (_theme_contentControl_emit = _theme_contentControl.emit) == null ? void 0 : _theme_contentControl_emit.call(_theme_contentControl, EVENTS.videoInfo, info.width, info.height);
            theme._videoInfo = info;
        }
    });
    theme == null ? void 0 : theme.on(EVENTS.resize, function() {
        var // rerender 画面
        _theme_contentControl_emit, _theme_contentControl;
        (_theme_contentControl = theme.contentControl) == null ? void 0 : (_theme_contentControl_emit = _theme_contentControl.emit) == null ? void 0 : _theme_contentControl_emit.call(_theme_contentControl, EVENTS.resize);
    });
    // 注：此处曾有 `theme.on('getDeviceInfo', …)` 监听，但全仓库没有任何地方 emit 该事件名，
    // 回调里也只有一条 console.warn。设备信息走的是 `theme.getDeviceInfoService()`（主动拉取）
    // 与 Device 控件的 props，不需要主题层再监听一个不存在的入站事件，故移除。
    // 若后续内核确实会 emit，请先在 `EVENTS` 中登记常量再绑定。
    theme == null ? void 0 : theme.on(EVENTS.firstFrameDisplay, function() {
        theme._disabled(false);
    });
    //
    theme == null ? void 0 : theme.on(EVENTS.play, function(playing) {
        var _theme_controls;
        if (playing) {
            var _theme_messageControl;
            (_theme_messageControl = theme.messageControl) == null ? void 0 : _theme_messageControl.hide();
        }
        if (theme == null ? void 0 : (_theme_controls = theme.controls) == null ? void 0 : _theme_controls.globalFullscreenControl) {
            if (!playing) {
                theme.controls.globalFullscreenControl.disabled = true;
            } else {
                theme.controls.globalFullscreenControl.disabled = false;
            }
        }
    });
    // =======================================================
    // 对讲
    // =======================================================
    theme.on(EVENTS.talkingChange, function(talking) {
        var _theme_controls, _theme_controls_talkControl, _theme_controls1;
        theme._talking = talking;
        if (((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.talkControl) && talking !== ((_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_talkControl = _theme_controls1.talkControl) == null ? void 0 : _theme_controls_talkControl.active)) {
            var _theme_controls_talkControl1, _theme_controls2;
            (_theme_controls2 = theme.controls) == null ? void 0 : (_theme_controls_talkControl1 = _theme_controls2.talkControl) == null ? void 0 : _theme_controls_talkControl1.emit(EVENTS.talkingChange, talking);
        }
    });
    theme.on(EVENTS.talkVolumeChange, function(value) {
        var _theme_controls_talkControl_emit, _theme_controls_talkControl, _theme_controls;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_talkControl = _theme_controls.talkControl) == null ? void 0 : (_theme_controls_talkControl_emit = _theme_controls_talkControl.emit) == null ? void 0 : _theme_controls_talkControl_emit.call(_theme_controls_talkControl, EVENTS.talkVolumeChange, value);
    });
    // =======================================================
    // 语音广播
    // =======================================================
    theme.on(EVENTS.broadcastPanelChange, function(active) {
        var _theme_controls, _theme_controls_broadcastControl, _theme_controls1;
        if (((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.broadcastControl) && active !== ((_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_broadcastControl = _theme_controls1.broadcastControl) == null ? void 0 : _theme_controls_broadcastControl.active)) {
            var _theme_controls_broadcastControl1, _theme_controls2;
            (_theme_controls2 = theme.controls) == null ? void 0 : (_theme_controls_broadcastControl1 = _theme_controls2.broadcastControl) == null ? void 0 : _theme_controls_broadcastControl1.emit(EVENTS.broadcastPanelChange, active);
        }
    });
    // 语音接口结果统一出口：广播面板内置接口与 theme.queryVoiceListService / sendVoiceService / sendVoiceOnceService
    // 都会派发 Control.broadcastApiResult，这里按 EVENTS.http 规则只派发一次
    theme.on(EVENTS.control.broadcastApiResult, function(result) {
        var _result_data;
        var i18nPrefix = result.api === 'queryVoiceList' ? 'QUERY_VOICE_LIST' : 'SEND_VOICE';
        theme.builderEvent(EVENTS.http[result.api], result.success ? 'http' : 'httpError', {
            data: (_result_data = result.data) != null ? _result_data : result,
            path: API[result.api]
        }, i18nPrefix + "_" + (result.success ? 'SUCCESS' : 'FAILED'));
    });
    // =======================================================
    // AI对话框
    // =======================================================
    theme.on(EVENTS.aichatChange, function(active) {
        var _theme_controls, _theme_controls_aiChatControl, _theme_controls1;
        if (((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.aiChatControl) && active !== ((_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_aiChatControl = _theme_controls1.aiChatControl) == null ? void 0 : _theme_controls_aiChatControl.active)) {
            var _theme_controls_aiChatControl1, _theme_controls2;
            (_theme_controls2 = theme.controls) == null ? void 0 : (_theme_controls_aiChatControl1 = _theme_controls2.aiChatControl) == null ? void 0 : _theme_controls_aiChatControl1.emit(EVENTS.aichatChange, active);
        }
    });
    // =======================================================
    // 告警消息
    // =======================================================
    theme.on(EVENTS.alarmMessageChange, function(active) {
        var _theme_controls;
        if ((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.alarmMessageControl) {
            theme.controls.alarmMessageControl._panelOpen = active;
        }
    });
    // =======================================================
    // 录像列表
    // =======================================================
    theme.on(EVENTS.recListChange, function(active) {
        var _theme_controls;
        if ((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.recListControl) {
            theme.controls.recListControl._panelOpen = active;
            if (theme.controls.recListControl.active !== active) {
                theme.controls.recListControl.active = active;
            }
        }
    });
    // =======================================================
    // 录制
    // =======================================================
    theme.on(EVENTS.recordingChange, function(recording) {
        var _theme_controls, _theme_controls_recordControl, _theme_controls1;
        theme._recording = recording;
        if (((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.recordControl) && recording !== ((_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_recordControl = _theme_controls1.recordControl) == null ? void 0 : _theme_controls_recordControl.active)) theme.controls.recordControl.active = recording;
    });
    // =======================================================
    // 清晰度
    // =======================================================
    theme.on(EVENTS.setVideoLevelList, function(list) {
        var _theme_controls_definitionControl_emit, _theme_controls_definitionControl, _theme_controls;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_definitionControl = _theme_controls.definitionControl) == null ? void 0 : (_theme_controls_definitionControl_emit = _theme_controls_definitionControl.emit) == null ? void 0 : _theme_controls_definitionControl_emit.call(_theme_controls_definitionControl, EVENTS.setVideoLevelList, list || []);
        // 外部重置清晰度
        if (theme.services) theme.services.videoLevelList[theme.services.getKeyName] = list;
    });
    theme.on(EVENTS.currentVideoLevel, function(item, level) {
        var _theme_controls_definitionControl_emit, _theme_controls_definitionControl, _theme_controls;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_definitionControl = _theme_controls.definitionControl) == null ? void 0 : (_theme_controls_definitionControl_emit = _theme_controls_definitionControl.emit) == null ? void 0 : _theme_controls_definitionControl_emit.call(_theme_controls_definitionControl, EVENTS.currentVideoLevel, item, level);
        theme._currentVideoLevel = item;
    });
    // =======================================================
    // 放大
    // =======================================================
    theme.on(EVENTS.zoomingChange, function(zooming) {
        var _theme_controls, _theme_controls_zoomControl, _theme_controls1;
        if (((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.zoomControl) && ((_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_zoomControl = _theme_controls1.zoomControl) == null ? void 0 : _theme_controls_zoomControl.active) !== zooming) {
            theme.controls.zoomControl.active = zooming;
        }
    });
    theme.on(EVENTS.zoomChange, function(zoom) {
        var _theme_controls, _theme_controls_zoomControl, _theme_controls1;
        if (((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.zoomControl) && ((_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_zoomControl = _theme_controls1.zoomControl) == null ? void 0 : _theme_controls_zoomControl.value) !== zoom) {
            theme.controls.zoomControl.value = zoom;
        }
    });
    // =======================================================
    // 倍速
    // =======================================================
    theme.on(EVENTS.speedChange, function(speed) {
        var _theme_controls_speedControl_emit, _theme_controls_speedControl, _theme_controls;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_speedControl = _theme_controls.speedControl) == null ? void 0 : (_theme_controls_speedControl_emit = _theme_controls_speedControl.emit) == null ? void 0 : _theme_controls_speedControl_emit.call(_theme_controls_speedControl, EVENTS.speedChange, speed);
    });
    // =======================================================
    // 码流（主码流 / 子码流）
    // =======================================================
    theme.on(EVENTS.streamTypeChange, function(streamTypeIn) {
        var _theme_controls_streamTypeControl_emit, _theme_controls_streamTypeControl, _theme_controls;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_streamTypeControl = _theme_controls.streamTypeControl) == null ? void 0 : (_theme_controls_streamTypeControl_emit = _theme_controls_streamTypeControl.emit) == null ? void 0 : _theme_controls_streamTypeControl_emit.call(_theme_controls_streamTypeControl, EVENTS.streamTypeChange, streamTypeIn);
    });
    // 默认不支持（不展示）；收到事件才展示。事件是内核下发的权威结果，省略载荷视为支持；
    // 控件渲染时拿不到事件的情况由 props.supportLocalRecordStreamType（theme getter 按能力集派生）兜底
    theme.on(EVENTS.supportLocalRecordStreamType, function(support, streamTypeIn) {
        var _theme_controls_streamTypeControl_setSupported, _theme_controls_streamTypeControl, _theme_controls;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_streamTypeControl = _theme_controls.streamTypeControl) == null ? void 0 : (_theme_controls_streamTypeControl_setSupported = _theme_controls_streamTypeControl.setSupported) == null ? void 0 : _theme_controls_streamTypeControl_setSupported.call(_theme_controls_streamTypeControl, support !== false, streamTypeIn);
    });
    // =======================================================
    // 回放片段
    // =======================================================
    theme.on(EVENTS.setAllDayRecTimes, function(list) {
        var _theme_controls_timeLineControl_emit, _theme_controls_timeLineControl, _theme_controls, _theme_controls_recListControl_emit, _theme_controls_recListControl, _theme_controls1, // 播放区间存在时录像列表已在服务端侧按区间查询，这里无需再过滤
        _theme_controls_segmentProgressControl_emit, _theme_controls_segmentProgressControl, _theme_controls2;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_timeLineControl = _theme_controls.timeLineControl) == null ? void 0 : (_theme_controls_timeLineControl_emit = _theme_controls_timeLineControl.emit) == null ? void 0 : _theme_controls_timeLineControl_emit.call(_theme_controls_timeLineControl, EVENTS.setAllDayRecTimes, list.list);
        (_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_recListControl = _theme_controls1.recListControl) == null ? void 0 : (_theme_controls_recListControl_emit = _theme_controls_recListControl.emit) == null ? void 0 : _theme_controls_recListControl_emit.call(_theme_controls_recListControl, EVENTS.setAllDayRecTimes, list.list);
        (_theme_controls2 = theme.controls) == null ? void 0 : (_theme_controls_segmentProgressControl = _theme_controls2.segmentProgressControl) == null ? void 0 : (_theme_controls_segmentProgressControl_emit = _theme_controls_segmentProgressControl.emit) == null ? void 0 : _theme_controls_segmentProgressControl_emit.call(_theme_controls_segmentProgressControl, EVENTS.setAllDayRecTimes, list.list);
    });
    theme.on(EVENTS.getOSDTime, function(time) {
        var _theme_controls_timeLineControl_emit, _theme_controls_timeLineControl, _theme_controls, _theme_controls_recListControl_emit, _theme_controls_recListControl, _theme_controls1, _theme_controls_segmentProgressControl_emit, _theme_controls_segmentProgressControl, _theme_controls2;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_timeLineControl = _theme_controls.timeLineControl) == null ? void 0 : (_theme_controls_timeLineControl_emit = _theme_controls_timeLineControl.emit) == null ? void 0 : _theme_controls_timeLineControl_emit.call(_theme_controls_timeLineControl, EVENTS.getOSDTime, time.data);
        (_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_recListControl = _theme_controls1.recListControl) == null ? void 0 : (_theme_controls_recListControl_emit = _theme_controls_recListControl.emit) == null ? void 0 : _theme_controls_recListControl_emit.call(_theme_controls_recListControl, EVENTS.getOSDTime, time.data);
        (_theme_controls2 = theme.controls) == null ? void 0 : (_theme_controls_segmentProgressControl = _theme_controls2.segmentProgressControl) == null ? void 0 : (_theme_controls_segmentProgressControl_emit = _theme_controls_segmentProgressControl.emit) == null ? void 0 : _theme_controls_segmentProgressControl_emit.call(_theme_controls_segmentProgressControl, EVENTS.getOSDTime, time.data);
    });
    // 区间播放结束：进度条需要把完成度补到末端（OSD 通常停在末端之前若干秒）
    theme.on(EVENTS.playbackEnd, function(data) {
        var _theme_controls_segmentProgressControl_emit, _theme_controls_segmentProgressControl, _theme_controls;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_segmentProgressControl = _theme_controls.segmentProgressControl) == null ? void 0 : (_theme_controls_segmentProgressControl_emit = _theme_controls_segmentProgressControl.emit) == null ? void 0 : _theme_controls_segmentProgressControl_emit.call(_theme_controls_segmentProgressControl, EVENTS.playbackEnd, data);
    });
    // =======================================================
    // 全屏
    // =======================================================
    theme == null ? void 0 : theme.on(EVENTS.fullscreenChange, function(info) {
        var // 语音广播 / AI 对话框 / 录像列表面板按全屏状态调整挂载节点与弹出方向
        _theme_controls_broadcastControl_emit, _theme_controls_broadcastControl, _theme_controls, _theme_controls_aiChatControl_emit, _theme_controls_aiChatControl, _theme_controls1, _theme_controls_recListControl_emit, _theme_controls_recListControl, _theme_controls2;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_broadcastControl = _theme_controls.broadcastControl) == null ? void 0 : (_theme_controls_broadcastControl_emit = _theme_controls_broadcastControl.emit) == null ? void 0 : _theme_controls_broadcastControl_emit.call(_theme_controls_broadcastControl, EVENTS.fullscreenChange, info);
        (_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_aiChatControl = _theme_controls1.aiChatControl) == null ? void 0 : (_theme_controls_aiChatControl_emit = _theme_controls_aiChatControl.emit) == null ? void 0 : _theme_controls_aiChatControl_emit.call(_theme_controls_aiChatControl, EVENTS.fullscreenChange, info);
        (_theme_controls2 = theme.controls) == null ? void 0 : (_theme_controls_recListControl = _theme_controls2.recListControl) == null ? void 0 : (_theme_controls_recListControl_emit = _theme_controls_recListControl.emit) == null ? void 0 : _theme_controls_recListControl_emit.call(_theme_controls_recListControl, EVENTS.fullscreenChange, info);
        if (theme.zoomUtil) {
            if ([
                0,
                180
            ].includes(theme.orientationAngle) && info.isMobile && info.isCurrentFullscreen) {
                var // 代表移动端播放内容节点被旋转了 90度
                _theme_zoomUtil_setTransform, _theme_zoomUtil;
                (_theme_zoomUtil = theme.zoomUtil) == null ? void 0 : (_theme_zoomUtil_setTransform = _theme_zoomUtil.setTransform) == null ? void 0 : _theme_zoomUtil_setTransform.call(_theme_zoomUtil, true);
            } else {
                var _theme_zoomUtil_setTransform1, _theme_zoomUtil1;
                (_theme_zoomUtil1 = theme.zoomUtil) == null ? void 0 : (_theme_zoomUtil_setTransform1 = _theme_zoomUtil1.setTransform) == null ? void 0 : _theme_zoomUtil_setTransform1.call(_theme_zoomUtil1, false);
            }
        }
    });
    theme == null ? void 0 : theme.on(EVENTS.orientationChange, function(angle) {
        var _theme_controls_broadcastControl_emit, _theme_controls_broadcastControl, _theme_controls, _theme_controls_aiChatControl_emit, _theme_controls_aiChatControl, _theme_controls1, _theme_controls_recListControl_emit, _theme_controls_recListControl, _theme_controls2;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_broadcastControl = _theme_controls.broadcastControl) == null ? void 0 : (_theme_controls_broadcastControl_emit = _theme_controls_broadcastControl.emit) == null ? void 0 : _theme_controls_broadcastControl_emit.call(_theme_controls_broadcastControl, EVENTS.orientationChange, angle);
        (_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_aiChatControl = _theme_controls1.aiChatControl) == null ? void 0 : (_theme_controls_aiChatControl_emit = _theme_controls_aiChatControl.emit) == null ? void 0 : _theme_controls_aiChatControl_emit.call(_theme_controls_aiChatControl, EVENTS.orientationChange, angle);
        (_theme_controls2 = theme.controls) == null ? void 0 : (_theme_controls_recListControl = _theme_controls2.recListControl) == null ? void 0 : (_theme_controls_recListControl_emit = _theme_controls_recListControl.emit) == null ? void 0 : _theme_controls_recListControl_emit.call(_theme_controls_recListControl, EVENTS.orientationChange, angle);
        if (theme.zoomUtil) {
            if ([
                0,
                180
            ].includes(angle) && Utils.isMobile && theme.isCurrentFullscreen) {
                var // 代表移动端播放内容节点被旋转了 90度
                _theme_zoomUtil_setTransform, _theme_zoomUtil;
                (_theme_zoomUtil = theme.zoomUtil) == null ? void 0 : (_theme_zoomUtil_setTransform = _theme_zoomUtil.setTransform) == null ? void 0 : _theme_zoomUtil_setTransform.call(_theme_zoomUtil, true);
            } else {
                var _theme_zoomUtil_setTransform1, _theme_zoomUtil1;
                (_theme_zoomUtil1 = theme.zoomUtil) == null ? void 0 : (_theme_zoomUtil_setTransform1 = _theme_zoomUtil1.setTransform) == null ? void 0 : _theme_zoomUtil_setTransform1.call(_theme_zoomUtil1, false);
            }
        }
    });
    // 日期选择器
    theme == null ? void 0 : theme.on(EVENTS.control.dateMonthChange, function(dates) {
        var _theme_controls_dateControl_emit, _theme_controls_dateControl, _theme_controls;
        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_dateControl = _theme_controls.dateControl) == null ? void 0 : (_theme_controls_dateControl_emit = _theme_controls_dateControl.emit) == null ? void 0 : _theme_controls_dateControl_emit.call(_theme_controls_dateControl, EVENTS.control.dateMonthChange, dates);
    });
}
/**
 * 控件向主题发现通信消息 control.on -> theme.emit ,仅用来转发控件的事件
 *
 * @param theme - Theme
 */ function _controlEventemitter(theme) {
    var _theme_controls, _theme_controls1, _theme_controls2, _theme_controls3, _theme_controls4, _theme_controls5, _theme_controls6, _theme_controls7, _theme_controls8, _theme_controls9, _theme_controls10, _theme_controls11, _theme_controls12, _theme_controls13, _theme_controls14, _theme_controls15, _theme_controls16, _theme_controls17, _theme_controls18, _theme_controls19, _theme_controls20, _theme_controls21, _theme_controls22, _theme_controls23, _theme_controls24, _theme_controls25, _theme_controls26, _theme_controls27;
    // Controls
    if (theme._recFooter) {
        theme._recFooter.on(EVENTS.theme.recFooterDestroy, function() {
            theme.emit(EVENTS.theme.recFooterDestroy);
        });
    }
    if (theme._mobileExtend) {
        theme._mobileExtend.on(EVENTS.theme.mobileExtendDestroy, function() {
            theme.emit(EVENTS.theme.mobileExtendDestroy);
        });
    }
    // 主题和控件之间通过 事件监听进行通信， （不推荐回调，因为控件不能定义统一回调函数和控件间通信不好做）
    // controls => theme => 对外
    if (theme._pauseControl) {
        // 播放暂停控件
        theme._pauseControl.on(EVENTS.control.play, function(playing, form) {
            if (!theme.playing) {
                theme.playing = playing;
                theme.emit(EVENTS.control.play, playing, form);
            }
        });
    }
    // 播放暂停控件
    if ((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.playControl) {
        // 播放暂停控件播放状态变化
        // prettier-ignore
        theme.controls.playControl.on(EVENTS.control.play, function(playing) {
            if (theme.playing !== playing) {
                theme.playing = playing;
                theme.emit(EVENTS.control.play, playing);
            }
        });
        theme.controls.playControl.on(EVENTS.control.playDestroy, function() {
            theme.emit(EVENTS.control.playDestroy);
        });
    }
    // 音量控件
    if ((_theme_controls1 = theme.controls) == null ? void 0 : _theme_controls1.volumeControl) {
        // 音量控件音量变化
        // prettier-ignore
        theme.controls.volumeControl.on(EVENTS.control.volumechange, function(volume, muted) {
            if (theme.muted !== muted) theme.muted = muted;
            if (theme.volume !== volume) theme.volume = volume;
            theme.emit(EVENTS.control.volumechange, volume, muted);
        });
        theme.controls.volumeControl.on(EVENTS.control.volumePanelOpenChange, function(open, volume, muted) {
            theme.emit(EVENTS.control.volumePanelOpenChange, open, volume, muted);
        });
        theme.controls.volumeControl.on(EVENTS.control.volumeDestroy, function() {
            theme.emit(EVENTS.control.volumeDestroy);
        });
    }
    // 云台控件
    if ((_theme_controls2 = theme.controls) == null ? void 0 : _theme_controls2.ptzControl) {
        theme.controls.ptzControl.on(EVENTS.control.ptzPanelOpenChange, function(open) {
            if (Utils.isMobile) theme.emit(CLEAR_TIMER_HEADER_FOOTER_ANIMATION, open);
            theme.emit(EVENTS.control.ptzPanelOpenChange, open);
        });
        theme.controls.ptzControl.on(EVENTS.control.ptzSpeedChange, function(speed) {
            theme.emit(EVENTS.control.ptzSpeedChange, speed);
            theme.emit(EVENTS.ptzSpeedChange, speed);
        });
        theme.controls.ptzControl.on(EVENTS.control.ptzError, function(info) {
            theme.emit(EVENTS.control.ptzError, info);
            var message = theme.i18n.t(info.localeKey);
            if (/^\[missing/.test(message)) {
                message = info.msg;
            }
            theme.emit(EVENTS.message, message + " [" + info.code + "]", 'ptzError', 2);
        });
        theme.controls.ptzControl.on(EVENTS.control.ptzDestroy, function() {
            theme.emit(EVENTS.control.ptzDestroy);
        });
    }
    // 录制控件
    if ((_theme_controls3 = theme.controls) == null ? void 0 : _theme_controls3.recordControl) {
        theme.controls.recordControl.on(EVENTS.control.recordingChange, function(recording) {
            if (theme.recording !== recording) theme.emit(EVENTS.control.recordingChange, recording);
        });
        theme.controls.recordControl.on(EVENTS.control.recordDestroy, function() {
            theme.emit(EVENTS.control.recordDestroy);
        });
    }
    // 对讲控件
    if ((_theme_controls4 = theme.controls) == null ? void 0 : _theme_controls4.talkControl) {
        theme.controls.talkControl.on(EVENTS.control.talkingChange, function(talking) {
            if (theme.talking !== talking) theme.emit(EVENTS.control.talkingChange, talking);
        });
        theme.controls.talkControl.on(EVENTS.control.talkDestroy, function() {
            theme.emit(EVENTS.control.talkDestroy);
        });
    }
    // 语音广播控件
    if ((_theme_controls5 = theme.controls) == null ? void 0 : _theme_controls5.broadcastControl) {
        theme.controls.broadcastControl.on(EVENTS.control.broadcastPanelChange, function(active) {
            theme.emit(EVENTS.control.broadcastPanelChange, active);
        });
        theme.controls.broadcastControl.on(EVENTS.control.broadcastDestroy, function() {
            theme.emit(EVENTS.control.broadcastDestroy);
        });
        // 广播面板自带接口：转发语音列表与接口结果（EVENTS.http 的派发见 _themeEventemitter，与 theme.xxxService 共用）
        theme.controls.broadcastControl.on(EVENTS.control.broadcastVoiceListChange, function(list) {
            theme.emit(EVENTS.control.broadcastVoiceListChange, list);
        });
        theme.controls.broadcastControl.on(EVENTS.control.broadcastApiResult, function(result) {
            theme.emit(EVENTS.control.broadcastApiResult, result);
        });
        // 广播面板录音：转发录音过程事件
        theme.controls.broadcastControl.on(EVENTS.control.broadcastVoiceRecorded, function(data) {
            theme.emit(EVENTS.control.broadcastVoiceRecorded, data);
        });
        theme.controls.broadcastControl.on(EVENTS.control.broadcastRecordStart, function() {
            theme.emit(EVENTS.control.broadcastRecordStart);
        });
        theme.controls.broadcastControl.on(EVENTS.control.broadcastRecordStop, function() {
            theme.emit(EVENTS.control.broadcastRecordStop);
        });
        theme.controls.broadcastControl.on(EVENTS.control.broadcastRecordComplete, function(voiceFile) {
            theme.emit(EVENTS.control.broadcastRecordComplete, voiceFile);
        });
    }
    // AI对话框
    if ((_theme_controls6 = theme.controls) == null ? void 0 : _theme_controls6.aiChatControl) {
        theme.controls.aiChatControl.on(EVENTS.control.aichatChange, function(active) {
            theme.emit(EVENTS.control.aichatChange, active);
        });
        theme.controls.aiChatControl.on(EVENTS.control.aichatDestroy, function() {
            theme.emit(EVENTS.control.aichatDestroy);
        });
        // 面板内的业务事件：转成主题级事件，SDK / 业务方无需直接拿面板实例
        theme.controls.aiChatControl.on(EVENTS.control.aichatMessageSent, function(data) {
            theme.emit(EVENTS.control.aichatMessageSent, data);
            theme.emit(EVENTS.aiMessageSent, data);
        });
        theme.controls.aiChatControl.on(EVENTS.control.aichatQuickAction, function(data) {
            theme.emit(EVENTS.control.aichatQuickAction, data);
            theme.emit(EVENTS.aiQuickAction, data);
        });
        theme.controls.aiChatControl.on(EVENTS.control.aichatViewAll, function(data) {
            theme.emit(EVENTS.control.aichatViewAll, data);
            theme.emit(EVENTS.aiViewAll, data);
        });
        theme.controls.aiChatControl.on(EVENTS.control.aichatVideoPlay, function(data) {
            theme.emit(EVENTS.control.aichatVideoPlay, data);
            theme.emit(EVENTS.aiVideoPlay, data);
        });
        theme.controls.aiChatControl.on(EVENTS.control.aichatUpgradeService, function(data) {
            theme.emit(EVENTS.control.aichatUpgradeService, data);
            theme.emit(EVENTS.aiUpgradeService, data);
        });
        theme.controls.aiChatControl.on(EVENTS.control.aichatError, function(data) {
            theme.emit(EVENTS.control.aichatError, data);
            theme.emit(EVENTS.aiChatError, data);
        });
    }
    // 直播按钮
    if ((_theme_controls7 = theme.controls) == null ? void 0 : _theme_controls7.liveControl) {
        theme.controls.liveControl.on(EVENTS.control.liveChange, function() {
            var _theme_controls;
            // 直接设置回放下拉控件为非激活状态
            if ((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.recDropdownControl) {
                theme.controls.recDropdownControl.active = false;
            }
            theme.emit(EVENTS.control.liveChange);
            theme.emit(EVENTS.playTypeChange, 'live');
        });
    }
    // 回放下拉
    if ((_theme_controls8 = theme.controls) == null ? void 0 : _theme_controls8.recDropdownControl) {
        theme.controls.recDropdownControl.on(EVENTS.control.recDropdownChange, function(type) {
            var _theme_controls;
            // 直接设置直播控件为非激活状态
            if ((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.liveControl) {
                theme.controls.liveControl.active = false;
            }
            theme.emit(EVENTS.control.recDropdownChange, type);
            theme.emit(EVENTS.playTypeChange, type);
        });
    }
    // 告警消息
    if ((_theme_controls9 = theme.controls) == null ? void 0 : _theme_controls9.alarmMessageControl) {
        theme.controls.alarmMessageControl.on(EVENTS.control.alarmMessageChange, function(active) {
            theme.emit(EVENTS.control.alarmMessageChange, active);
        });
    }
    // 录像列表
    if ((_theme_controls10 = theme.controls) == null ? void 0 : _theme_controls10.recListControl) {
        theme.controls.recListControl.on(EVENTS.control.recListChange, function(active) {
            theme.emit(EVENTS.control.recListChange, active);
        });
        theme.controls.recListControl.on(EVENTS.control.recListDestroy, function() {
            theme.emit(EVENTS.control.recListDestroy);
        });
    }
    // 播放地址切换后同步 Live/RecDropdown 激活状态
    // changePlayUrl 后 urlInfo 已更新，firstFrameDisplay 表示新地址播放成功
    // 注意：_controlEventemitter 每次 _renderTheme 都会执行，这里的监听挂在 theme 上，
    // 必须先移除上一次的引用，避免 changeTheme 反复切换导致监听器无限累积（内存泄漏 + 重复执行）。
    if (theme._onFirstFrameSync) {
        theme.removeListener(EVENTS.firstFrameDisplay, theme._onFirstFrameSync);
        theme._onFirstFrameSync = null;
    }
    if (((_theme_controls11 = theme.controls) == null ? void 0 : _theme_controls11.liveControl) || ((_theme_controls12 = theme.controls) == null ? void 0 : _theme_controls12.recDropdownControl) || ((_theme_controls13 = theme.controls) == null ? void 0 : _theme_controls13.streamTypeControl)) {
        theme._onFirstFrameSync = function() {
            var _theme_controls, _theme_controls1, _theme_controls2;
            var urlInfo = theme.urlInfo;
            // 码流切换只在本地回放显示；地址里带了码流信息时一并同步当前码流
            if ((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.streamTypeControl) {
                var _ref;
                theme.controls.streamTypeControl.syncByRecType(theme.playType);
                var streamTypeIn = +((_ref = urlInfo == null ? void 0 : urlInfo.streamTypeIn) != null ? _ref : 0);
                if (streamTypeIn === 1 || streamTypeIn === 2) theme.controls.streamTypeControl.emit(EVENTS.streamTypeChange, streamTypeIn);
            }
            if ((_theme_controls1 = theme.controls) == null ? void 0 : _theme_controls1.liveControl) {
                theme.controls.liveControl._syncActiveByUrlInfo(urlInfo);
            }
            if ((_theme_controls2 = theme.controls) == null ? void 0 : _theme_controls2.recDropdownControl) {
                theme.controls.recDropdownControl._syncActiveByUrlInfo(urlInfo);
            }
        };
        theme.on(EVENTS.firstFrameDisplay, theme._onFirstFrameSync);
    }
    // 缩放控件
    if ((_theme_controls14 = theme.controls) == null ? void 0 : _theme_controls14.zoomControl) {
        theme.controls.zoomControl.on(EVENTS.control.zoomChange, function(value, _percent, _range) {
            if (theme.zoom !== value) {
                theme.zoom = value;
                theme.emit(EVENTS.control.zoomChange, value);
            }
        });
        theme.controls.zoomControl.on(EVENTS.control.zoomPanelOpenChange, function(open, _zoom) {
            if (theme.zooming !== open) {
                theme.zooming = open;
                theme.emit(EVENTS.control.zoomPanelOpenChange, open);
            }
        });
        theme.controls.zoomControl.on(EVENTS.control.zoomDestroy, function() {
            if (theme.zooming) {
                theme.zoom = 1;
                theme.zooming = false;
            }
            theme.emit(EVENTS.control.zoomDestroy);
        });
    }
    // 清晰度控件
    if ((_theme_controls15 = theme.controls) == null ? void 0 : _theme_controls15.definitionControl) {
        theme.controls.definitionControl.on(EVENTS.control.definitionPanelOpenChange, function(open, definition, item) {
            theme.emit(CLEAR_TIMER_HEADER_FOOTER_ANIMATION, open, definition);
            theme.emit(EVENTS.control.definitionPanelOpenChange, open, definition, item);
        });
        theme.controls.definitionControl.on(EVENTS.control.definitionChange, function(definition, item) {
            theme.emit(EVENTS.control.definitionChange, definition, item);
        });
        theme.controls.definitionControl.on(EVENTS.control.definitionDestroy, function() {
            theme.emit(EVENTS.control.definitionDestroy);
        });
    }
    // 倍速控件
    if ((_theme_controls16 = theme.controls) == null ? void 0 : _theme_controls16.speedControl) {
        theme.controls.speedControl.on(EVENTS.control.speedPanelOpenChange, function(open, speed, item) {
            theme.emit(CLEAR_TIMER_HEADER_FOOTER_ANIMATION, open, speed);
            theme.emit(EVENTS.control.speedPanelOpenChange, open, speed, item);
        });
        theme.controls.speedControl.on(EVENTS.control.speedChange, function(speed, item) {
            theme.emit(EVENTS.control.speedChange, speed, item);
        });
        theme.controls.speedControl.on(EVENTS.control.speedDestroy, function() {
            theme.emit(EVENTS.control.speedDestroy);
        });
    }
    // 码流切换控件
    if ((_theme_controls17 = theme.controls) == null ? void 0 : _theme_controls17.streamTypeControl) {
        theme.controls.streamTypeControl.on(EVENTS.control.streamTypePanelOpenChange, function(open, streamTypeIn, item) {
            theme.emit(CLEAR_TIMER_HEADER_FOOTER_ANIMATION, open, streamTypeIn);
            theme.emit(EVENTS.control.streamTypePanelOpenChange, open, streamTypeIn, item);
        });
        theme.controls.streamTypeControl.on(EVENTS.control.streamTypeChange, function(streamTypeIn, item) {
            theme.emit(EVENTS.control.streamTypeChange, streamTypeIn, item);
        });
        theme.controls.streamTypeControl.on(EVENTS.control.streamTypeDestroy, function() {
            theme.emit(EVENTS.control.streamTypeDestroy);
        });
    }
    // 截图控件
    if ((_theme_controls18 = theme.controls) == null ? void 0 : _theme_controls18.capturePictureControl) {
        theme.controls.capturePictureControl.on(EVENTS.control.capturePicture, function(options) {
            theme.emit(EVENTS.control.capturePicture, options);
        });
        theme.controls.capturePictureControl.on(EVENTS.control.capturePictureDestroy, function() {
            theme.emit(EVENTS.control.capturePictureDestroy);
        });
    }
    // 全屏控件
    if ((_theme_controls19 = theme.controls) == null ? void 0 : _theme_controls19.fullscreenControl) {
        theme.controls.fullscreenControl.on(EVENTS.control.fullscreenDestroy, function() {
            theme.emit(EVENTS.control.fullscreenDestroy);
        });
    }
    // 全局全屏控件
    if ((_theme_controls20 = theme.controls) == null ? void 0 : _theme_controls20.globalFullscreenControl) {
        theme.controls.globalFullscreenControl.on(EVENTS.control.globalFullscreenDestroy, function() {
            theme.emit(EVENTS.control.globalFullscreenDestroy);
        });
    }
    // 设备信息控件
    if ((_theme_controls21 = theme.controls) == null ? void 0 : _theme_controls21.deviceControl) {
        theme.controls.deviceControl.on(EVENTS.control.deviceDestroy, function() {
            theme.emit(EVENTS.control.deviceDestroy);
        });
    }
    // 回放类型切换控件
    if ((_theme_controls22 = theme.controls) == null ? void 0 : _theme_controls22.recControl) {
        // prettier-ignore
        theme.controls.recControl.on(EVENTS.control.recTypeChange, function(type) {
            if (theme.playType !== type) {
                var _theme__headerMoreControl, _theme_controls_speedControl_emit, _theme_controls_speedControl, _theme_controls, _theme_controls_streamTypeControl_emit, _theme_controls_streamTypeControl, _theme_controls1;
                theme.emit(EVENTS.control.recTypeChange, type);
                theme.emit(EVENTS.playTypeChange, type);
                if ((_theme__headerMoreControl = theme._headerMoreControl) == null ? void 0 : _theme__headerMoreControl.picker) {
                    theme._headerMoreControl.picker.open = false;
                }
                (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_speedControl = _theme_controls.speedControl) == null ? void 0 : (_theme_controls_speedControl_emit = _theme_controls_speedControl.emit) == null ? void 0 : _theme_controls_speedControl_emit.call(_theme_controls_speedControl, EVENTS.control.recTypeChange, type);
                (_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_streamTypeControl = _theme_controls1.streamTypeControl) == null ? void 0 : (_theme_controls_streamTypeControl_emit = _theme_controls_streamTypeControl.emit) == null ? void 0 : _theme_controls_streamTypeControl_emit.call(_theme_controls_streamTypeControl, EVENTS.control.recTypeChange, type);
            }
        });
        theme.controls.recControl.on(EVENTS.control.recDestroy, function() {
            theme.emit(EVENTS.control.recDestroy);
        });
    }
    // 回放片段进度条控件：拖动/点击后与时间轴共用同一条 seek 通道，
    // 这里必须把控件实例上的事件中继到 theme，否则 SDK 层收不到（拖动看似生效但不会 seek）
    if ((_theme_controls23 = theme.controls) == null ? void 0 : _theme_controls23.segmentProgressControl) {
        theme.controls.segmentProgressControl.on(EVENTS.control.timeLineChange, function(date) {
            theme.emit(EVENTS.control.timeLineChange, date);
        });
    }
    // 时间轴控件
    if ((_theme_controls24 = theme.controls) == null ? void 0 : _theme_controls24.timeLineControl) {
        theme.controls.timeLineControl.on(EVENTS.control.timeLineChange, function(date) {
            theme.emit(EVENTS.control.timeLineChange, date);
        });
        theme.controls.timeLineControl.on(EVENTS.control.timeLinePanelOpenChange, function(open) {
            var _theme_controls_dateControl, _theme_controls, _theme_controls_timeControl, _theme_controls1;
            if ((_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_dateControl = _theme_controls.dateControl) == null ? void 0 : _theme_controls_dateControl.datePicker) {
                var _theme_controls_dateControl_datePicker, _theme_controls_dateControl1, _theme_controls2;
                (_theme_controls2 = theme.controls) == null ? void 0 : (_theme_controls_dateControl1 = _theme_controls2.dateControl) == null ? void 0 : (_theme_controls_dateControl_datePicker = _theme_controls_dateControl1.datePicker) == null ? void 0 : _theme_controls_dateControl_datePicker.hide();
            }
            if ((_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_timeControl = _theme_controls1.timeControl) == null ? void 0 : _theme_controls_timeControl.timePicker) {
                var _theme_controls_timeControl_timePicker, _theme_controls_timeControl1, _theme_controls3;
                (_theme_controls3 = theme.controls) == null ? void 0 : (_theme_controls_timeControl1 = _theme_controls3.timeControl) == null ? void 0 : (_theme_controls_timeControl_timePicker = _theme_controls_timeControl1.timePicker) == null ? void 0 : _theme_controls_timeControl_timePicker.hide();
            }
            theme.emit(EVENTS.control.timeLinePanelOpenChange, open);
        });
        theme.controls.timeLineControl.on(EVENTS.control.timeLineDestroy, function() {
            theme.emit(EVENTS.control.timeLineDestroy);
        });
        // this.emit("TimeLine.onSectionIconClick", result)
        theme.controls.timeLineControl.on('TimeLine.onSectionIconClick', function(result) {
            var _theme_controls;
            if ((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.recListControl) {
                var _theme_controls_recListControl, _theme_controls1;
                (_theme_controls1 = theme.controls) == null ? void 0 : (_theme_controls_recListControl = _theme_controls1.recListControl) == null ? void 0 : _theme_controls_recListControl.emit('TimeLine.onSectionIconClick', result);
            }
            theme.emit('TimeLine.onSectionIconClick', result);
        });
    }
    // 日历控件
    if ((_theme_controls25 = theme.controls) == null ? void 0 : _theme_controls25.dateControl) {
        theme.controls.dateControl.on(EVENTS.control.datePanelOpenChange, function(open, date) {
            theme.emit(EVENTS.control.datePanelOpenChange, open, date);
        });
        theme.controls.dateControl.on(EVENTS.control.dateChange, function(date) {
            theme.emit(EVENTS.control.dateChange, date);
        });
        theme.controls.dateControl.on(EVENTS.control.datePanelMonthChange, function(date, month) {
            theme.emit(EVENTS.control.datePanelMonthChange, date, month);
        });
        theme.controls.dateControl.on(EVENTS.control.datePanelYearChange, function(date, year) {
            theme.emit(EVENTS.control.datePanelYearChange, date, year);
        });
        theme.controls.dateControl.on(EVENTS.control.dateDestroy, function() {
            theme.emit(EVENTS.control.dateDestroy);
        });
    }
    // 时间控件
    if ((_theme_controls26 = theme.controls) == null ? void 0 : _theme_controls26.timeControl) {
        theme.controls.timeControl.on(EVENTS.control.timePanelOpenChange, function(open, time) {
            theme.emit(EVENTS.control.timePanelOpenChange, open, time);
        });
        theme.controls.timeControl.on(EVENTS.control.timeChange, function(time) {
            theme.emit(EVENTS.control.timeChange, time);
        });
    }
    // 回放片段列表
    if ((_theme_controls27 = theme.controls) == null ? void 0 : _theme_controls27.recListControl) {
        theme.controls.recListControl.on(EVENTS.control.recListCardClick, function(section, index, sections) {
            theme.emit(EVENTS.control.recListCardClick, section, index, sections);
        });
    }
}
var ignoreList = [
    EVENTS.getOSDTime,
    EVENTS.setAllDayRecTimes,
    EVENTS.talkVolumeChange,
    EVENTS.control.recListCardClick
];
/**
 * 打印所有事件触发日志（仅主题层， 没有控件层因为已经透传到主题层了）
 * @param theme
 */ function _bindEventLogger(theme, events) {
    Object.values(events).forEach(function(eventName) {
        var typedEventName = eventName;
        if (ignoreList.includes(typedEventName)) {
            return;
        }
        if (typeof typedEventName === 'string') {
            theme.on(typedEventName, function() {
                for(var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++){
                    args[_key] = arguments[_key];
                }
                try {
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
                    theme.logger.log('[Event]', typedEventName, JSON.stringify(args));
                } catch (error) {
                    var // 有些对象是不能序列化的， 请不要通过事件进行通信, 有些可能会有引用导致内存泄漏
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
                    _theme_logger;
                    (_theme_logger = theme.logger).warn.apply(_theme_logger, [].concat([
                        '[Event]',
                        typedEventName
                    ], args));
                }
            });
        } else if (Object.prototype.toString.call(typedEventName) === '[object Object]') {
            _bindEventLogger(theme, eventName);
        }
    });
}

/**
 * 重新调整播放器窗口大小
 *
 * Adjust the player window size
 *
 * @param theme - Theme 实例
 * @param {number | string} width 宽度（number 类型默认px, 支持字符串大小 "100%" | "50vw"）
 * @param {number | string} height 高度（number 类型默认px, 支持字符串大小 "100%" | "50vh"）
 * @since 0.0.1
 * @example
 * ```ts
 * theme.resize(600, 400) // 600px * 400px
 * theme.resize("600px", "400px") // 600px * 400px
 * theme.resize("50%", "1vh")
 * theme.resize("2em", "2rem")
 * // 事件监听 event, 这里是具体的宽高（单位px）
 * theme.on(Theme.EVENTS.resize, (width: number, height: number) => {})
 * ```
 * @returns {void}
 *
 * @remarks
 * 只写 `width` / `height` 两个属性，**不再拼接 `style.cssText`**。
 * 旧实现每次调用都执行 `style.cssText += ...`，等于把整条 inline style 读出来、
 * 拼上新的声明、再整体重新解析一遍：重复调用时字符串里会不断堆叠同名声明
 * （`width: 600px; width: 500px;`），虽然浏览器最终只取最后一条、视觉结果不变，
 * 但每次都触发完整的样式解析与重算，调用越频繁开销越大。
 * 单属性赋值是增量更新，只影响该属性。
 *
 * 未传（或传空串 / null）的维度保持原样，不会重置为 `auto`。
 */ function _resize(theme, width, height) {
    var $container = theme.$container;
    if (!$container) return;
    var style = $container.style;
    // 纯数字（含小数）按 px 处理，其余非空字符串原样透传（'100%' / '50vw' / '2em' …）
    if (width !== undefined && width !== null && width !== '') {
        style.width = /^\d+(\.\d+)?$/.test(String(width)) ? "" + width + "px" : String(width);
    }
    if (height !== undefined && height !== null && height !== '') {
        style.height = /^\d+(\.\d+)?$/.test(String(height)) ? "" + height + "px" : String(height);
    }
}

function _defineProperties$6(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$6(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$6(Constructor.prototype, protoProps);
    return Constructor;
}
function _extends$s() {
    _extends$s = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$s.apply(this, arguments);
}
function _inherits$q(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$q(subClass, superClass);
}
function _set_prototype_of$q(o, p) {
    _set_prototype_of$q = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$q(o, p);
}
var ZOOM_DEFAULT_OPTIONS = {
    open: false,
    max: 8
};
/**
 * 电子放大控件
 * @category Control
 */ var Zoom = /*#__PURE__*/ function(Control) {
    _inherits$q(Zoom, Control);
    function Zoom(options) {
        var _this;
        _this = Control.call(this, _extends$s({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'zoom'
        })) || this, _this._value = 1, _this._isRotated = false;
        _this._options = Object.assign({}, ZOOM_DEFAULT_OPTIONS, options || {});
        _this._render();
        _this.emit(EVENTS.zoomChange, function(zoom) {
            if (_this._progress) {
                _this.value = zoom;
            }
        });
        return _this;
    }
    var _proto = Zoom.prototype;
    _proto._render = function _render() {
        var _this = this;
        var _this_locale, _this__options_rootContainer, _this__options_props, _this__options_props1;
        this.$container.innerHTML = IconComponents.zoom({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_ZOOM
        });
        this._$zoomPanel = document.createElement('div');
        this._$zoomPanel.className = PREFIX_CLASS + "-zoom-panel " + PREFIX_CLASS + "-hide";
        (_this__options_rootContainer = this._options.rootContainer) == null ? void 0 : _this__options_rootContainer.appendChild(this._$zoomPanel);
        // 最大值小于1 默认为 8 倍数， 最大值向下取整
        var max = this._options.max <= 1 ? 8 : Math.floor(this._options.max);
        this._isRotated = !!((_this__options_props = this._options.props) == null ? void 0 : _this__options_props.isCurrentFullscreen) && [
            0,
            180
        ].includes((_this__options_props1 = this._options.props) == null ? void 0 : _this__options_props1.orientationAngle);
        this._progress = new Progress({
            container: this._$zoomPanel,
            defaultValue: 1,
            range: [
                1,
                max
            ],
            step: 1,
            showMinus: true,
            showPlus: true,
            showPercent: true,
            isRotated: this._isRotated,
            onChange: function onChange(value, percent, range) {
                if (value !== _this._value) {
                    _this._value = value;
                    _this._options.onChange == null ? void 0 : _this._options.onChange.call(_this._options, value, percent, range);
                    _this.emit(EVENTS.control.zoomChange, value, percent, range);
                }
            },
            renderText: function renderText(value) {
                return "" + value + "X";
            }
        });
    };
    _proto.reset = function reset(hide) {
        if (this.active) {
            var _this__$zoomPanel_classList, _this__$zoomPanel;
            (_this__$zoomPanel = this._$zoomPanel) == null ? void 0 : (_this__$zoomPanel_classList = _this__$zoomPanel.classList) == null ? void 0 : _this__$zoomPanel_classList.add("" + PREFIX_CLASS + "-hide");
            if (this._progress) this._progress.value = 1;
            this.active = false;
            Control.prototype.reset.call(this, hide);
        }
    };
    _proto.destroy = function destroy() {
        var // Progress 的委托监听需一并销毁，否则销毁后残留监听引用已移除的面板节点
        _this__progress_destroy, _this__progress;
        (_this__progress = this._progress) == null ? void 0 : (_this__progress_destroy = _this__progress.destroy) == null ? void 0 : _this__progress_destroy.call(_this__progress);
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        this._progress = null;
        if (this._options.rootContainer && this._$zoomPanel) {
            var _this__options_rootContainer;
            (_this__options_rootContainer = this._options.rootContainer) == null ? void 0 : _this__options_rootContainer.removeChild(this._$zoomPanel);
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this._$zoomPanel = null;
        }
        Control.prototype.destroy.call(this);
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        this.active = !this.active;
        Control.prototype._onControlClick.call(this, e);
    };
    _create_class$6(Zoom, [
        {
            key: "value",
            get: function get() {
                return this._value;
            },
            set: function set(value) {
                if (this._progress && this._value !== value) {
                    this._progress.value = value;
                    this._value = value;
                }
            }
        },
        {
            key: "active",
            get: /**
   * 是否激活
   */ function get() {
                return this._active;
            },
            set: function set(active) {
                this._active = active;
                this._updateActiveState(active);
                if (this.active) {
                    var _this__$zoomPanel_classList, _this__$zoomPanel;
                    (_this__$zoomPanel = this._$zoomPanel) == null ? void 0 : (_this__$zoomPanel_classList = _this__$zoomPanel.classList) == null ? void 0 : _this__$zoomPanel_classList.remove("" + PREFIX_CLASS + "-hide");
                    this.emit(EVENTS.control.zoomPanelOpenChange, true);
                } else {
                    var _this__$zoomPanel_classList1, _this__$zoomPanel1;
                    (_this__$zoomPanel1 = this._$zoomPanel) == null ? void 0 : (_this__$zoomPanel_classList1 = _this__$zoomPanel1.classList) == null ? void 0 : _this__$zoomPanel_classList1.add("" + PREFIX_CLASS + "-hide");
                    if (this._progress) this._progress.value = 1;
                    this.emit(EVENTS.control.zoomPanelOpenChange, false);
                }
            }
        },
        {
            key: "isRotated",
            get: function get() {
                return this._isRotated;
            },
            set: function set(rotated) {
                if (this._progress) {
                    this._progress.isRotate(rotated);
                }
            }
        }
    ]);
    return Zoom;
}(Control);

function _extends$r() {
    _extends$r = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$r.apply(this, arguments);
}
function __zoom(theme, container, options) {
    theme.zoomUtil = new Zoom$1(container, _extends$r({}, options || {}, {
        min: 1,
        onChange: function onChange(zoom, reset) {
            if (zoom !== theme._zoom) {
                var _options_onChange;
                theme.zoom = zoom;
                options == null ? void 0 : (_options_onChange = options.onChange) == null ? void 0 : _options_onChange.call(options, zoom, reset);
            }
        },
        onTranslateChange: function onTranslateChange(pos) {
            var _options_onTranslateChange;
            theme.emit(EVENTS.zoomTranslateChange, pos);
            options == null ? void 0 : (_options_onTranslateChange = options.onTranslateChange) == null ? void 0 : _options_onTranslateChange.call(options, pos);
        },
        onTap: options == null ? void 0 : options.onTap
    }));
}

function asyncGeneratorStep$8(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator$8(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep$8(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep$8(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _extends$q() {
    _extends$q = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$q.apply(this, arguments);
}
function _ts_generator$8(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
/** 兼容 themeData中不规范的 key */ var replaceKey = {
    sound: 'volume',
    webExpend: 'fullscreen',
    expend: 'globalFullscreen',
    pantile: 'ptz',
    recordvideo: 'record',
    hd: 'definition'
};
/**
 * 过滤控件
 * @param {IThemeData} themeData 主题数据
 * @returns
 */ function _filterControls(themeData) {
    var _ref;
    var _themeData_header, _themeData_footer;
    var data = {};
    data.autoFocus = (_ref = themeData == null ? void 0 : themeData.autoFocus) != null ? _ref : 3; // 3s
    data.poster = (themeData == null ? void 0 : themeData.poster) || ''; //
    var deviceControls = [];
    var recControls = [];
    // WARN： 除了 'deviceID', 'deviceName'， 'rec', 'cloudRec', 'cloudRecord' 做特殊处理, 只能放置在顶部， 其它不做处理，如果配置渲染的有问题需要开发者自行修改
    // FIXME: 暂时不去重， 让开发者自己去修改
    // prettier-ignore
    var headerBtnList = ((themeData == null ? void 0 : (_themeData_header = themeData.header) == null ? void 0 : _themeData_header.btnList) || []).filter(function(item) {
        // TODO: 因为 'deviceID', 'deviceName'， 'rec', 'cloudRec', 'cloudRecord' 是两个组， 并且要在头部（移动端特殊处理）
        // prettier-ignore
        if (item.isrender !== 0 && [
            "deviceID",
            "deviceName"
        ].includes(item.iconId)) {
            deviceControls.push(item);
            return false;
        }
        if (item.isrender !== 0 && REC_GROUP.includes(item.iconId)) {
            // TODO: 因为回放是一组， 位置以第一个位置为准
            recControls.push(recControls[0] ? _extends$q({}, item, {
                part: recControls[0].part
            }) : item);
            return false;
        }
        return item.isrender !== 0;
    }).map(function(item) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        if (replaceKey[item.iconId]) {
            item.iconId = replaceKey[item.iconId];
        }
        return item;
    });
    // prettier-ignore
    var footerBtnList = ((themeData == null ? void 0 : (_themeData_footer = themeData.footer) == null ? void 0 : _themeData_footer.btnList) || []).filter(function(item) {
        // TODO: 因为 'deviceID', 'deviceName'， 'rec', 'cloudRec', 'cloudRecord' 是两个组， 并且要在头部（移动端特殊处理）
        // prettier-ignore
        if (item.isrender !== 0 && DEVICE_INFO_GROUP.includes(item.iconId)) {
            deviceControls.push(item);
            return false;
        }
        if (item.isrender !== 0 && REC_GROUP.includes(item.iconId)) {
            // TODO: 因为回放是一组， 位置以第一个位置为准
            recControls.push(recControls[0] ? _extends$q({}, item, {
                part: recControls[0].part
            }) : item);
            return false;
        }
        return item.isrender !== 0;
    }).map(function(item) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        if (replaceKey[item.iconId]) {
            item.iconId = replaceKey[item.iconId];
        }
        return item;
    });
    // prettier-ignore
    if (headerBtnList.length > 0 || deviceControls.length > 0 || recControls.length > 0) {
        var _themeData_header1, _themeData_header2, _themeData_header3;
        data.header = {};
        // 兼容老版本和平台配置的主题
        data.header.color = themeData == null ? void 0 : (_themeData_header1 = themeData.header) == null ? void 0 : _themeData_header1.color;
        data.header.backgroundColor = themeData == null ? void 0 : (_themeData_header2 = themeData.header) == null ? void 0 : _themeData_header2.backgroundColor; // 单独处理
        data.header.activeColor = themeData == null ? void 0 : (_themeData_header3 = themeData.header) == null ? void 0 : _themeData_header3.activeColor;
        // 这里顺序是 设备信息 > 回放 > 其他
        data.header.btnList = [].concat(deviceControls || [], recControls || [], headerBtnList || []);
    } else {
        data.header = undefined;
    }
    if (footerBtnList.length > 0) {
        var _themeData_footer1, _themeData_footer2, _themeData_footer3;
        data.footer = {};
        // 兼容老版本和平台配置的主题
        data.footer.color = themeData == null ? void 0 : (_themeData_footer1 = themeData.footer) == null ? void 0 : _themeData_footer1.color;
        data.footer.backgroundColor = themeData == null ? void 0 : (_themeData_footer2 = themeData.footer) == null ? void 0 : _themeData_footer2.backgroundColor;
        data.footer.activeColor = themeData == null ? void 0 : (_themeData_footer3 = themeData.footer) == null ? void 0 : _themeData_footer3.activeColor;
        data.footer.btnList = footerBtnList;
    } else {
        //
        data.footer = undefined;
    }
    return data;
}
/**
 * 过滤左右控件
 * @param btnList 控件列表
 * @returns
 */ // prettier-ignore
function _filterLeftRightControls(btnList) {
    var left = btnList.filter(function(item) {
        return item.part === "left";
    });
    var right = btnList.filter(function(item) {
        return item.part === "right";
    });
    return [
        left,
        right
    ];
}
/**
 * 获取主题数据 (主题优先级： template > themeDate)
 * @param theme 主题实例
 * @param data 主题数据或模板id(萤石开放平台轻应用32位模板字符串)或模板名称
 * @returns
 */ function getThemeData(theme, data) {
    return _async_to_generator$8(function() {
        var themeData, _theme_logger, template, e;
        return _ts_generator$8(this, function(_state) {
            switch(_state.label){
                case 0:
                    themeData = data;
                    if (!(typeof data === 'string' && data.length < 32)) return [
                        3,
                        1
                    ];
                    if (data === 'simple') return [
                        2,
                        null
                    ];
                    // 渲染主题模板
                    themeData = TEMPLATES[data];
                    // 修复：此前判的是 `!data`，而这个分支里 data 必然是非空字符串，告警永远不会发出，
                    // 传了不存在的模板名只会静默返回 undefined。应当判查表结果。
                    if (!themeData) {
                        (_theme_logger = theme.logger) == null ? void 0 : _theme_logger.warn("Theme template " + data + " is not exist!");
                        themeData = null;
                    }
                    return [
                        2,
                        themeData
                    ];
                case 1:
                    if (!(typeof data === 'string' && data.length === 32)) return [
                        3,
                        7
                    ];
                    _state.label = 2;
                case 2:
                    _state.trys.push([
                        2,
                        5,
                        ,
                        6
                    ]);
                    if (!theme.services) return [
                        3,
                        4
                    ];
                    return [
                        4,
                        theme.services.getThemeDataByTemplate(data)
                    ];
                case 3:
                    template = _state.sent();
                    if (template) return [
                        2,
                        template
                    ];
                    // 请求返回前已销毁则静默返回，不在已释放的 theme 上派发事件
                    if (theme.destroyed) return [
                        2,
                        null
                    ];
                    theme.emit(EVENTS.message, theme.i18n.t('FETCH_THEME_FAILED') + ' ' + data, 'themeError');
                    return [
                        2,
                        null
                    ];
                case 4:
                    return [
                        2,
                        null
                    ];
                case 5:
                    e = _state.sent();
                    // 请求被中止（destroy/重新渲染）或已销毁：静默返回
                    if (theme.destroyed || (e == null ? void 0 : e.name) === 'AbortError') return [
                        2,
                        null
                    ];
                    theme.emit(EVENTS.message, theme.i18n.t('FETCH_THEME_FAILED') + ' ' + data, 'themeError');
                    return [
                        2,
                        null
                    ];
                case 6:
                    return [
                        3,
                        8
                    ];
                case 7:
                    if (Object.prototype.toString.call(data) === '[object Object]') {
                        // 渲染主题数据
                        return [
                            2,
                            data
                        ];
                    } else {
                        // 当前主题数据为空，不渲染也不会继续执行
                        return [
                            2,
                            null
                        ];
                    }
                case 8:
                    return [
                        2
                    ];
            }
        });
    })();
}

function hexToRgbaWithOpacity(hex, opacity) {
    if (opacity === void 0) opacity = 0.8;
    // 移除#号
    hex = hex.replace(/^#/, '');
    // 处理3位和4位HEX
    if (hex.length === 3 || hex.length === 4) {
        hex = hex.split('').map(function(char) {
            return char + char;
        }).join('');
    }
    // 解析RGB值
    var r = parseInt(hex.substring(0, 2), 16);
    var g = parseInt(hex.substring(2, 4), 16);
    var b = parseInt(hex.substring(4, 6), 16);
    return "rgba(" + r + ", " + g + ", " + b + ", " + opacity + ")";
}
function rgbToRgbaWithOpacity(rgbString, opacity) {
    if (opacity === void 0) opacity = 0.8;
    // 提取RGB值
    var rgbMatch = rgbString.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (rgbMatch) {
        var r = rgbMatch[1];
        var g = rgbMatch[2];
        var b = rgbMatch[3];
        return "rgba(" + r + ", " + g + ", " + b + ", " + opacity + ")";
    }
    return '';
}
function rgbOrHexToRgbaWithOpacity(color, opacity) {
    if (opacity === void 0) opacity = 0.8;
    var hexRegex = /^#([A-Fa-f0-9]{3,4}|[A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/;
    var rgbRegex = /^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(,\s*[\d.]+)?\s*\)$/;
    if (hexRegex.test(color)) {
        return hexToRgbaWithOpacity(color, opacity);
    } else if (rgbRegex.test(color)) {
        return rgbToRgbaWithOpacity(color, opacity);
    }
    return '';
}

/**
 * Header
 */ var Component = /*#__PURE__*/ function() {
    function Component(options) {
        if (options === void 0) options = {};
        this._options = options;
        this.$container = document.createElement('div');
        this._defaultClass = PREFIX_CLASS + "-" + this._options.cType;
        if (this._options.cType) {
            this.$container.classList.add(this._defaultClass);
        }
        if (options == null ? void 0 : options.className) {
            this.$container.classList.add(options.className);
        }
        // -------------------------------------
        // 兼容老版本和平台配置的主题
        // -------------------------------------
        if (options == null ? void 0 : options.color) {
            this.$container.style.cssText += "--" + PREFIX_CLASS + "-default-color: " + options.color + ";";
        }
        if (options == null ? void 0 : options.activeColor) {
            this.$container.style.cssText += "--" + PREFIX_CLASS + "-active-color: " + options.activeColor + ";";
        }
        //
        if (options == null ? void 0 : options.backgroundColor) {
            // 颜色转不透明度为 0.8, 仅支持 Hex 颜色、rgb颜色 和 rgba颜色
            var bgColor = rgbOrHexToRgbaWithOpacity(options == null ? void 0 : options.backgroundColor);
            if (bgColor) {
                if (this._options.cType === 'header') {
                    bgColor = "background: linear-gradient(0deg, transparent 0, " + bgColor + ");";
                } else if (this._options.cType === 'footer') {
                    bgColor = "background: linear-gradient(180deg, transparent 0, " + bgColor + ");";
                }
            } else {
                bgColor = "background: " + (options == null ? void 0 : options.backgroundColor) + ";";
            }
            this.$container.style.cssText += "" + bgColor + ";";
        }
        // ----------------------------
        if (options.getPopupContainer) {
            this.$popupContainer = options.getPopupContainer == null ? void 0 : options.getPopupContainer.call(options);
        } else {
            this.$popupContainer = document.body;
        }
        this.$left = document.createElement('div');
        this.$left.classList.add("" + this._defaultClass + "-left");
        this.$right = document.createElement('div');
        this.$right.classList.add("" + this._defaultClass + "-right");
        this.$container.appendChild(this.$left);
        this.$container.appendChild(this.$right);
        this.$popupContainer.appendChild(this.$container);
    }
    var _proto = Component.prototype;
    /**
   * 销毁 header
   */ _proto.destroy = function destroy() {
        var _this_$popupContainer;
        (_this_$popupContainer = this.$popupContainer) == null ? void 0 : _this_$popupContainer.removeChild(this.$container);
    };
    return Component;
}();

function _extends$p() {
    _extends$p = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$p.apply(this, arguments);
}
function _inherits$p(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$p(subClass, superClass);
}
function _set_prototype_of$p(o, p) {
    _set_prototype_of$p = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$p(o, p);
}
var Footer = /*#__PURE__*/ function(Component) {
    _inherits$p(Footer, Component);
    function Footer(options) {
        if (options === void 0) options = {};
        return Component.call(this, _extends$p({}, options, {
            cType: 'footer'
        })) || this;
    }
    return Footer;
}(Component);

function _extends$o() {
    _extends$o = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$o.apply(this, arguments);
}
function _inherits$o(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$o(subClass, superClass);
}
function _set_prototype_of$o(o, p) {
    _set_prototype_of$o = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$o(o, p);
}
var Header = /*#__PURE__*/ function(Component) {
    _inherits$o(Header, Component);
    function Header(options) {
        if (options === void 0) options = {};
        return Component.call(this, _extends$o({}, options, {
            cType: 'header'
        })) || this;
    }
    return Header;
}(Component);

/**
 * 监听鼠标移动或移动端点击改变 Header 和 Footer 的显示隐藏;
 * PC 中窗口鼠标在header footer 移动（mousemove）, 不允许消失及不要冒泡
 * Mobile 中窗口点击在header footer 上（pointerdown/touchstart）, 不允许消失及不要冒泡
 * @param {HTMLElement} $container 容器节点
 * @param {number} second 显示的时间（ms）默认 3000ms
 * @returns {ICleanupFunc}
 */ // prettier-ignore
function interactiveHF($container, second, callback) {
    if (second === void 0) second = 3000;
    var _timer = null;
    var _open = false;
    var _alwaysDisplay = false;
    var _$header = $container.querySelector("." + PREFIX_CLASS + "-header");
    var _$footer = $container.querySelector("." + PREFIX_CLASS + "-footer");
    var _clearTimeout = function _clearTimeout() {
        if (_timer) {
            clearTimeout(_timer);
            _timer = null;
        }
    };
    var _show = function _show() {
        _clearTimeout == null ? void 0 : _clearTimeout();
        _$header == null ? void 0 : _$header.classList.remove("" + PREFIX_CLASS + "-hide-transition");
        _$footer == null ? void 0 : _$footer.classList.remove("" + PREFIX_CLASS + "-hide-transition");
        if (!_open) {
            // eslint-disable-next-line n/no-callback-literal
            callback(true);
        }
        _open = true;
    };
    var _hide = function _hide() {
        if (_alwaysDisplay) {
            return;
        }
        _clearTimeout == null ? void 0 : _clearTimeout();
        // 暂停状态 footer 不隐藏
        if ($container.classList.contains("" + PREFIX_CLASS + "-player-pause")) return;
        _$header == null ? void 0 : _$header.classList.add("" + PREFIX_CLASS + "-hide-transition");
        _$footer == null ? void 0 : _$footer.classList.add("" + PREFIX_CLASS + "-hide-transition");
        if (_open) {
            // eslint-disable-next-line n/no-callback-literal
            callback(false);
        }
        _open = false;
    };
    var _setTimeoutShow = function _setTimeoutShow() {
        _show == null ? void 0 : _show();
        _timer = setTimeout(function() {
            _clearTimeout == null ? void 0 : _clearTimeout();
            _hide == null ? void 0 : _hide();
        }, second);
    };
    var _headerFooterMousemove = function _headerFooterMousemove(e) {
        var // 鼠标在header footer 移动, 不允许消失及不要冒泡
        _e_stopPropagation;
        e == null ? void 0 : (_e_stopPropagation = e.stopPropagation) == null ? void 0 : _e_stopPropagation.call(e);
        _clearTimeout == null ? void 0 : _clearTimeout();
    };
    var _touchStart = function _touchStart() {
        if (_open) {
            _hide == null ? void 0 : _hide();
        } else {
            _setTimeoutShow == null ? void 0 : _setTimeoutShow();
        }
    };
    var _headerFooterTouchStart = function _headerFooterTouchStart(e) {
        var // 移动端特殊处理， 点击 header footer不允许消失及不要冒泡
        _e_stopPropagation;
        e == null ? void 0 : (_e_stopPropagation = e.stopPropagation) == null ? void 0 : _e_stopPropagation.call(e);
        _setTimeoutShow == null ? void 0 : _setTimeoutShow();
    };
    _setTimeoutShow();
    if (Utils.isMobile && _touchStart) {
        var eventName = "click";
        // 因为移动端 移动事件不好用，所以使用 touchstart 来控制显示隐藏
        $container.addEventListener(eventName, _touchStart);
        if (_$footer) {
            _$footer.addEventListener(eventName, _headerFooterTouchStart);
        }
        if (_$header) {
            _$header.addEventListener(eventName, _headerFooterTouchStart);
        }
    } else {
        // 兼容 PC 端和部分不兼容 click 事件
        // 点击窗口展示 Header 和 Footer, mouseleave 移出隐藏Header 和 Footer， 不支持 mouseleave 事件的需要定时器隐藏Header 和 Footer
        var eventName1 = window.PointerEvent ? "pointerdown" : "click";
        $container.addEventListener(eventName1, _setTimeoutShow);
        $container.addEventListener('mousemove', _setTimeoutShow);
        $container.addEventListener('mouseleave', _hide);
        if (_$footer) {
            var _$footer_addEventListener, _$footer_addEventListener1;
            _$footer == null ? void 0 : (_$footer_addEventListener = _$footer.addEventListener) == null ? void 0 : _$footer_addEventListener.call(_$footer, eventName1, _headerFooterMousemove);
            _$footer == null ? void 0 : (_$footer_addEventListener1 = _$footer.addEventListener) == null ? void 0 : _$footer_addEventListener1.call(_$footer, "mousemove", _headerFooterMousemove);
        }
        if (_$header) {
            var _$header_addEventListener, _$header_addEventListener1;
            _$header == null ? void 0 : (_$header_addEventListener = _$header.addEventListener) == null ? void 0 : _$header_addEventListener.call(_$header, eventName1, _headerFooterMousemove);
            _$header == null ? void 0 : (_$header_addEventListener1 = _$header.addEventListener) == null ? void 0 : _$header_addEventListener1.call(_$header, "mousemove", _headerFooterMousemove);
        }
    }
    /**
     * 销毁
     */ var cleanup = function cleanup() {
        if ($container) {
            if (Utils.isMobile && _touchStart) {
                var eventName = "click";
                $container.removeEventListener(eventName, _touchStart);
                if (_$footer && _headerFooterTouchStart) {
                    _$footer.removeEventListener(eventName, _headerFooterTouchStart);
                }
                if (_$header && _headerFooterTouchStart) {
                    _$header.removeEventListener(eventName, _headerFooterTouchStart);
                }
            }
            if (_hide || _setTimeoutShow) {
                var eventName1 = window.PointerEvent ? "pointerdown" : "click";
                $container.removeEventListener(eventName1, _setTimeoutShow);
                $container.removeEventListener('mousemove', _setTimeoutShow); // 不要被 header 和 footer 冒泡过来
                $container.removeEventListener('mouseleave', _hide);
                if (_$footer && _headerFooterMousemove) {
                    var _$footer_removeEventListener, _$footer_removeEventListener1;
                    _$footer == null ? void 0 : (_$footer_removeEventListener = _$footer.removeEventListener) == null ? void 0 : _$footer_removeEventListener.call(_$footer, eventName1, _headerFooterMousemove);
                    _$footer == null ? void 0 : (_$footer_removeEventListener1 = _$footer.removeEventListener) == null ? void 0 : _$footer_removeEventListener1.call(_$footer, "mousemove", _headerFooterMousemove);
                }
                if (_$header && _headerFooterMousemove) {
                    var _$header_removeEventListener, _$header_removeEventListener1;
                    _$header == null ? void 0 : (_$header_removeEventListener = _$header.removeEventListener) == null ? void 0 : _$header_removeEventListener.call(_$header, eventName1, _headerFooterMousemove);
                    _$header == null ? void 0 : (_$header_removeEventListener1 = _$header.removeEventListener) == null ? void 0 : _$header_removeEventListener1.call(_$header, "mousemove", _headerFooterMousemove);
                }
            }
            _touchStart = null;
            _setTimeoutShow = null;
            _hide = null;
            _show = null;
            _headerFooterTouchStart = null;
            _headerFooterMousemove = null;
            _clearTimeout == null ? void 0 : _clearTimeout();
            _clearTimeout = null;
            _alwaysDisplay = false;
        }
    };
    return {
        cleanup: cleanup,
        clearTimeout: function clearTimeout1() {
            _clearTimeout == null ? void 0 : _clearTimeout();
            _alwaysDisplay = true;
        },
        setTimeoutShow: function setTimeoutShow() {
            _setTimeoutShow == null ? void 0 : _setTimeoutShow();
            _alwaysDisplay = false;
        },
        hide: _hide
    };
}

function _extends$n() {
    _extends$n = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$n.apply(this, arguments);
}
function _inherits$n(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$n(subClass, superClass);
}
function _set_prototype_of$n(o, p) {
    _set_prototype_of$n = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$n(o, p);
}
/**
 * 全局全屏
 * 主题和播放器不提供全局全屏的api， 如果开发者想要可以参考这个组件自己实现
 * @category Control
 */ var GlobalFullscreen = /*#__PURE__*/ function(Fullscreen) {
    _inherits$n(GlobalFullscreen, Fullscreen);
    function GlobalFullscreen(options) {
        return Fullscreen.call(this, _extends$n({}, options, {
            controlType: 'button',
            classNameSuffix: 'global-fullscreen'
        })) || this;
    }
    var _proto = GlobalFullscreen.prototype;
    _proto._render = function _render() {
        var _this_locale, _this_locale1;
        this.$container.innerHTML = IconComponents.exitGlobalFullscreen({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_EXIT_GLOBAL_FULLSCREEN
        }) + IconComponents.globalFullscreen({
            title: (_this_locale1 = this.locale) == null ? void 0 : _this_locale1.BTN_GLOBAL_FULLSCREEN
        });
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick() {
        // 网页全屏的情况下 还可以执行全局全屏
        if (this.isCurrentFullscreen && this._$rootContainer.classList.contains("" + PREFIX_CLASS + "-global-fullscreen")) {
            var _this__fullscreenUtil;
            this._$rootContainer.classList.remove("" + PREFIX_CLASS + "-global-fullscreen");
            (_this__fullscreenUtil = this._fullscreenUtil) == null ? void 0 : _this__fullscreenUtil.exitFullscreen();
        } else {
            var _this__fullscreenUtil1;
            this._$rootContainer.classList.add("" + PREFIX_CLASS + "-global-fullscreen");
            (_this__fullscreenUtil1 = this._fullscreenUtil) == null ? void 0 : _this__fullscreenUtil1.fullscreen();
        }
    };
    return GlobalFullscreen;
}(Fullscreen);

function _extends$m() {
    _extends$m = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$m.apply(this, arguments);
}
function _inherits$m(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$m(subClass, superClass);
}
function _set_prototype_of$m(o, p) {
    _set_prototype_of$m = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$m(o, p);
}
/**
 * 截图控件，点击后会触发截图事件， 截图数据会通过 onCapture 回调函数返回
 * @category Control
 */ var CapturePicture = /*#__PURE__*/ function(Control) {
    _inherits$m(CapturePicture, Control);
    function CapturePicture(options) {
        var _this;
        _this = Control.call(this, _extends$m({}, options, {
            tagName: 'span',
            classNameSuffix: 'capture-picture'
        })) || this, _this._timer = null;
        _this.options = options;
        _this._render();
        if (typeof _this.options.onCapture === 'function') {
            // 监听截图结果事件
            _this.on(EVENTS.control.capturePictureResult, _this.options.onCapture);
        }
        return _this;
    }
    var _proto = CapturePicture.prototype;
    _proto.destroy = function destroy() {
        if (this._timer) {
            clearTimeout(this._timer);
            this._timer = null;
        }
        Control.prototype.destroy.call(this);
    };
    _proto._render = function _render() {
        var _this_locale;
        this.$container.innerHTML = IconComponents.capturePicture({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_CAPTURE
        });
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        var _this = this;
        var _this_options_type, _this_options_cloudRecUpload;
        this.active = true;
        this.emit(EVENTS.control.capturePicture, {
            type: (_this_options_type = this.options.type) != null ? _this_options_type : 'download',
            quality: this.options.quality || 0.9,
            cloudRecUpload: (_this_options_cloudRecUpload = this.options.cloudRecUpload) != null ? _this_options_cloudRecUpload : true
        });
        if (this._timer) {
            clearTimeout(this._timer);
            this._timer = null;
        }
        this._timer = setTimeout(function() {
            if (_this._timer) {
                clearTimeout(_this._timer);
                _this._timer = null;
            }
            _this.active = false;
        }, 200);
        Control.prototype._onControlClick.call(this, e);
    };
    return CapturePicture;
}(Control);

function _defineProperties$5(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$5(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$5(Constructor.prototype, protoProps);
    return Constructor;
}
function _extends$l() {
    _extends$l = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$l.apply(this, arguments);
}
function _inherits$l(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$l(subClass, superClass);
}
function _set_prototype_of$l(o, p) {
    _set_prototype_of$l = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$l(o, p);
}
function _type_of$b(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/**
 * 云台控件
 * @category Control
 */ var Ptz = /*#__PURE__*/ function(Control) {
    _inherits$l(Ptz, Control);
    function Ptz(options) {
        var _this;
        _this = Control.call(this, _extends$l({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'ptz'
        })) || this, _this._isRotated = false;
        _this._options = options;
        _this._render();
        _this._onDBlPanelClick = _this._onDBlPanelClick.bind(_this);
        return _this;
    }
    var _proto = Ptz.prototype;
    _proto.destroy = function destroy() {
        var _this_$panel, _this_$panel_remove, _this_$panel1;
        if (this._ptzControl) {
            this._ptzControl.destroy();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this._ptzControl = null;
        }
        if (this._ptzControl1) {
            this._ptzControl1.destroy();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this._ptzControl1 = null;
        }
        (_this_$panel = this.$panel) == null ? void 0 : _this_$panel.removeEventListener('dblclick', this._onDBlPanelClick);
        (_this_$panel1 = this.$panel) == null ? void 0 : (_this_$panel_remove = _this_$panel1.remove) == null ? void 0 : _this_$panel_remove.call(_this_$panel1);
        // 销毁后置空，避免 active setter 继续操作已移除的节点
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        this.$panel = null;
        Control.prototype.destroy.call(this);
    };
    _proto._render = function _render() {
        var _this_locale;
        this.$container.innerHTML = IconComponents.ptz({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_PTZ
        });
        this._renderPanel();
    };
    _proto._renderPanel = function _renderPanel() {
        if (this._options.rootContainer) {
            this.$panel = document.createElement('div');
            this.$panel.classList.add("" + PREFIX_CLASS + "-ptz-panel", "" + PREFIX_CLASS + "-hide");
            this._options.rootContainer.appendChild(this.$panel);
            this.$turntable = document.createElement('div');
            this.$turntable.classList.add("" + PREFIX_CLASS + "-ptz-turntable");
            this.$panel.appendChild(this.$turntable);
            // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            this._ptzControl = new controlPtz.Ptz(this.$turntable, _extends$l({}, this._options, {
                onSpeedChange: this._onSpeedChange.bind(this),
                onDirection: this._onDirection.bind(this)
            }));
            this.$panel.addEventListener('dblclick', this._onDBlPanelClick);
        }
    };
    _proto.renderMobileExtend = function renderMobileExtend($container) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        if (!this._ptzControl1) this._ptzControl1 = new controlPtz.MobilePtz($container, _extends$l({}, this._options, {
            onSpeedChange: this._onSpeedChange.bind(this),
            onDirection: this._onDirection.bind(this)
        }));
    };
    _proto.updateOptions = function updateOptions(options) {
        if (options === void 0) options = {};
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$b(options)) !== 'object') return;
        Control.prototype.updateOptions.call(this, options);
        this._options = _extends$l({}, this._options, options);
        // 只把底层云台认识的服务配置透传下去，避免把 urlInfo / props 等主题字段写进面板配置
        var next = {};
        [
            'accessToken',
            'channelNo',
            'deviceSerial',
            'token',
            'env'
        ].forEach(function(key) {
            if (key in options) next[key] = options[key];
        });
        if (this._ptzControl) {
            this._ptzControl.updateOptions(next);
        }
        if (this._ptzControl1) {
            // 修复：此前误写成 this._ptzControl，移动端扩展区域的云台拿不到新凭据，
            // 换 accessToken 或切设备后移动端云台会继续用旧值请求
            this._ptzControl1.updateOptions(next);
        }
    };
    _proto._onSpeedChange = function _onSpeedChange(speed) {
        this.emit(EVENTS.control.ptzSpeedChange, speed);
        this._options.onSpeedChange == null ? void 0 : this._options.onSpeedChange.call(this._options, speed);
    };
    _proto._onDirection = function _onDirection(requestData) {
        var _this = this;
        return function(responseResult) {
            var _responseResult_result;
            var code = +(responseResult.code || (responseResult == null ? void 0 : (_responseResult_result = responseResult.result) == null ? void 0 : _responseResult_result.code));
            if (requestData.type === 'start' && code !== 200) {
                _this.emit(EVENTS.control.ptzError, {
                    code: code,
                    // prettier-ignore
                    localeKey: requestData.btn === 'zoom' && code === 60000 ? 'NOT_SUPPORT_DEVICE_ZOOM' : requestData.btn === 'focal' && code === 60006 ? 'NOT_SUPPORT_FOCUS' : '38' + code,
                    msg: responseResult.msg
                });
            }
        };
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        Control.prototype._onControlClick.call(this, e);
        this.active = !this.active;
    };
    _proto._onDBlPanelClick = function _onDBlPanelClick(e) {
        e.stopPropagation();
        e.preventDefault();
    };
    _proto.reset = function reset(hide) {
        this.active = false;
    };
    _create_class$5(Ptz, [
        {
            key: "isRotated",
            get: function get() {
                return this._isRotated;
            },
            set: function set(rotated) {
                // 控件销毁后 _ptzControl 已被置空
                if (this._ptzControl) this._ptzControl.isRotate = rotated;
                this._isRotated = rotated;
            }
        },
        {
            key: "active",
            get: function get() {
                return this._active;
            },
            set: function set(active) {
                if (this._disabled && !this._active) {
                    // 不允许禁用情况下激活
                    return;
                }
                this._active = active;
                this._updateActiveState(active);
                if (this._active) {
                    var _this_$panel;
                    (_this_$panel = this.$panel) == null ? void 0 : _this_$panel.classList.remove("" + PREFIX_CLASS + "-hide");
                } else {
                    var _this_$panel1;
                    (_this_$panel1 = this.$panel) == null ? void 0 : _this_$panel1.classList.add("" + PREFIX_CLASS + "-hide");
                }
            }
        }
    ]);
    return Ptz;
}(Control);
/**
   * 云台是对设备的实时控制，回放场景下转动云台不影响已录制的画面。
   *
   * 依据是语义与 mobileRec 模板（不含云台）。`pcRec` 模板的配置里虽然还留着 `pantile`，
   * 但实测在回放地址下它不会被渲染出来，因此这里声明为 live-only 不会对内置模板误报。
   */ Ptz.supportedPlayTypes = [
    'live'
];

function formatTime(seconds, format) {
    if (format === void 0) format = 'MM:SS';
    var hours = Math.floor(seconds / 3600);
    var minutes = Math.floor(seconds % 3600 / 60);
    var secs = seconds % 60;
    var pad = function pad(num) {
        return num.toString().padStart(2, '0');
    };
    return format.replace('HH', pad(hours)).replace('MM', pad(minutes)).replace('SS', pad(secs));
}

function _defineProperties$4(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$4(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$4(Constructor.prototype, protoProps);
    return Constructor;
}
function _extends$k() {
    _extends$k = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$k.apply(this, arguments);
}
function _inherits$k(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$k(subClass, superClass);
}
function _set_prototype_of$k(o, p) {
    _set_prototype_of$k = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$k(o, p);
}
var RECORD_DEFAULT_OPTIONS = {
    maxDuration: 3600
};
/**
 * 录制控件，点击开始录制，再次点击停止录制，
 * 录制开始到结束会依次触发 `startRecord` 和 `stopRecord` 事件
 *
 * 注意：
 *  1. 录制过程中会占用浏览器内存, 请根据实际情况进行配置
 *  2. 录制时间很短可能会因为浏览器的限制或没有I帧而无法生成有效的视频文件
 * @category Control
 */ var Record = /*#__PURE__*/ function(Control) {
    _inherits$k(Record, Control);
    function Record(options) {
        var _this;
        _this = Control.call(this, _extends$k({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'record'
        })) || this, /** 计时秒 */ _this._seconds = 0;
        _this._options = Object.assign({}, RECORD_DEFAULT_OPTIONS, options);
        _this._render();
        return _this;
    }
    var _proto = Record.prototype;
    /**
   * 渲染图标
   */ _proto._render = function _render() {
        var _this_locale;
        this.$container.innerHTML = IconComponents.record({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_RECORDVIDEO
        });
    };
    /**
   * 渲染计时器
   */ _proto._renderTimer = function _renderTimer() {
        var _this = this;
        var _this__options_rootContainer, _this__options;
        this._timerNode = document.createElement('span');
        this._timerNode.className = "" + PREFIX_CLASS + "-record-timer";
        (_this__options = this._options) == null ? void 0 : (_this__options_rootContainer = _this__options.rootContainer) == null ? void 0 : _this__options_rootContainer.appendChild(this._timerNode);
        this._timerNode.innerHTML = IconComponents.recordCircle() + '<span class="' + PREFIX_CLASS + '-record-timer-time">' + formatTime(this._seconds) + "<span>";
        var $time = this._timerNode.querySelector("." + PREFIX_CLASS + "-record-timer-time");
        this._timer = setInterval(function() {
            _this._seconds++;
            if (_this._seconds >= _this._options.maxDuration) {
                // 录制时长不能超过一个小时, 因为录制的数据需要占用浏览器内存
                _this._destroyTimer();
                return;
            }
            if ($time) $time.innerHTML = "" + formatTime(_this._seconds);
        }, 1000);
    };
    _proto.reset = function reset() {
        if (this.active) {
            this.active = false;
            Control.prototype.reset.call(this);
        }
    };
    _proto.destroy = function destroy() {
        this._destroyTimer();
        Control.prototype.destroy.call(this);
    };
    /**
   * 销毁定时器和销毁节点
   */ _proto._destroyTimer = function _destroyTimer() {
        this._seconds = 0;
        if (this._timer) {
            clearInterval(this._timer);
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this._timer = null;
        }
        if (this._timerNode) {
            this._timerNode.remove();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this._timerNode = null;
        }
        this._active = false;
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        this.active = !this.active;
        Control.prototype._onControlClick.call(this, e);
    };
    _create_class$4(Record, [
        {
            key: "active",
            get: /**
   * 是否激活
   */ function get() {
                return this._active;
            },
            set: function set(active) {
                // 控件销毁后不再启动录制计时器，避免 setInterval 泄漏
                if (!this.$container) return;
                if (this._disabled && !this._active) {
                    // 不允许禁用情况下激活
                    return;
                }
                if (this._active !== active) {
                    this._active = active;
                    this._updateActiveState(active);
                    if (this.active) {
                        this._renderTimer();
                    } else {
                        this._destroyTimer();
                    }
                    this.emit(EVENTS.control.recordingChange, this._active);
                }
            }
        }
    ]);
    return Record;
}(Control);

function asyncGeneratorStep$7(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator$7(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep$7(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep$7(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _defineProperties$3(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$3(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$3(Constructor.prototype, protoProps);
    return Constructor;
}
function _extends$j() {
    _extends$j = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$j.apply(this, arguments);
}
function _inherits$j(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$j(subClass, superClass);
}
function _set_prototype_of$j(o, p) {
    _set_prototype_of$j = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$j(o, p);
}
function _ts_generator$7(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
/**
 * 对讲控件
 *
 * navigator.mediaDevices.getUserMedia {@link https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia} 返回一个 Promise 对象，
 * 成功后会resolve回调一个 MediaStream 对象。若用户拒绝了使用权限，或者需要的媒体源不可用，
 * promise会reject回调一个 PermissionDeniedError 或者 NotFoundError 。
 *
 * @category Control
 */ var Talk = /*#__PURE__*/ function(Control) {
    _inherits$j(Talk, Control);
    function Talk(options) {
        var _this;
        _this = Control.call(this, _extends$j({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'talk'
        })) || this, _this._value = 0;
        _this._options = options;
        _this._render();
        _this.on(EVENTS.talkingChange, function(talking) {
            if (_this.active !== talking) {
                _this.active = talking;
                _this._render();
            }
        });
        _this.on(EVENTS.talkVolumeChange, function(value) {
            var _this__options_onChange, _this__options;
            _this.value = value;
            (_this__options = _this._options) == null ? void 0 : (_this__options_onChange = _this__options.onChange) == null ? void 0 : _this__options_onChange.call(_this__options, value);
        });
        return _this;
    }
    var _proto = Talk.prototype;
    _proto._render = function _render() {
        var _this_locale, _this_locale1;
        this.$container.innerHTML = this.active ? IconComponents.talkGrowth({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_TALK
        }) : IconComponents.talk({
            title: (_this_locale1 = this.locale) == null ? void 0 : _this_locale1.BTN_TALK
        });
    };
    _proto.reset = function reset(hide) {
        if (this.active) {
            this._value = 0;
            this.active = false;
            this._render();
            this.emit(EVENTS.control.talkingChange, false);
            Control.prototype.reset.call(this, hide);
        }
    };
    /**
   * 销毁对讲
   */ _proto.destroy = function destroy() {
        if (this.active) {
            this.reset();
        }
        Control.prototype.destroy.call(this);
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        var _this = this, _superprop_get__onControlClick = function _superprop_get__onControlClick() {
            return Control.prototype._onControlClick;
        };
        return _async_to_generator$7(function() {
            return _ts_generator$7(this, function(_state) {
                _superprop_get__onControlClick().call(_this, e);
                this.active = !this.active;
                this.emit(EVENTS.control.talkingChange, this.active);
                this._render();
                return [
                    2
                ];
            });
        }).call(this);
    };
    _create_class$3(Talk, [
        {
            key: "value",
            get: /**
   * 获取当前值
   */ function get() {
                return this._value;
            },
            set: /**
   * 设置当前值 [0-1]
   */ function set(value) {
                // 没有激活状态，则不处理
                if (!this.active) {
                    return;
                }
                if (value < 0 || value > 1) {
                    return;
                }
                this._value = value;
                var gainType = 'silent';
                if (value > 0 && value < 0.25) {
                    gainType = 'low';
                } else if (value >= 0.25 && value < 0.5) {
                    gainType = 'normal';
                } else if (value >= 0.5 && value < 0.75) {
                    gainType = 'high';
                } else if (value >= 0.75) {
                    gainType = 'deafening';
                }
                var className = Array.from(this.$container.classList).find(function(className) {
                    return className.startsWith("" + PREFIX_CLASS + "-talk-gain-");
                });
                if (className) this.$container.classList.remove(className);
                this.$container.classList.add(PREFIX_CLASS + "-talk-gain-" + gainType);
            }
        }
    ]);
    return Talk;
}(Control);
/** 对讲是实时上行通道，只有直播场景有意义 */ Talk.supportedPlayTypes = [
    'live'
];

function asyncGeneratorStep$6(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator$6(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep$6(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep$6(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _extends$i() {
    _extends$i = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$i.apply(this, arguments);
}
function _inherits$i(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$i(subClass, superClass);
}
function _set_prototype_of$i(o, p) {
    _set_prototype_of$i = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$i(o, p);
}
function _ts_generator$6(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
function _type_of$a(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/** 移动端非全屏：挂 body，底部弹出 */ var MOBILE_PANEL_HEIGHT$2 = '60%';
/** 移动端全屏：挂播放器窗口，右侧弹出（窗口已横屏） */ var MOBILE_FULLSCREEN_PANEL_WIDTH$2 = '50%';
/**
 * 沿原型链找到 Drawer 的 `updateOptions`（第一个不是 Broadcast 自身的实现），按布局重建面板 DOM。
 * Drawer 重建后保持开合状态，内容节点原样挂回，不影响面板内的语音列表与录音状态。
 */ function updateDrawerLayout(panel, options) {
    var _proto_updateOptions;
    var proto = Object.getPrototypeOf(Object.getPrototypeOf(panel));
    while(proto && !Object.prototype.hasOwnProperty.call(proto, 'updateOptions'))proto = Object.getPrototypeOf(proto);
    proto == null ? void 0 : (_proto_updateOptions = proto.updateOptions) == null ? void 0 : _proto_updateOptions.call(panel, options);
}
/**
 * 语音广播控件
 *
 * 按钮控件，点击打开 / 关闭云广播面板（`@ezuikit/control-broadcast`）。
 *
 * 面板自带开放平台接口：打开时自动查询语音列表（自动翻页），点击语音项 / 录音结束后自动下发。
 * 控件把面板的结果转成控件事件，由主题转发：
 * - 语音列表加载完：`Control.broadcastVoiceListChange(list)`
 * - 内置接口每次调用完成：`Control.broadcastApiResult({ api, success, code, msg, data })`
 * - 录到有效语音：`Control.broadcastVoiceRecorded({ voiceFile, deviceSerial, channelNo })`
 * - 开始录音 / 停止录音：`Control.broadcastRecordStart()` / `Control.broadcastRecordStop()`
 * - 录音完成：`Control.broadcastRecordComplete(voiceFile)`
 *
 * @category Control
 */ var Broadcast = /*#__PURE__*/ function(Control) {
    _inherits$i(Broadcast, Control);
    function Broadcast(options) {
        var _this;
        var _options_props;
        _this = Control.call(this, _extends$i({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'broadcast'
        })) || this, /**
   * 云广播面板，首次打开时才创建：
   * 面板会直接访问麦克风与 DOM，放到渲染阶段会在页面加载时就做这些事
   */ _this._panel = null, /** 外部同步状态（`broadcastPanelChange`）期间不再向外派发，避免回环 */ _this._syncing = false, /** 播放器窗口是否全屏（移动端为模拟全屏，窗口旋转横屏） */ _this._isCurrentFullscreen = false, /** 面板当前应用的布局，用来判断全屏 / 旋转后是否需要重建 */ _this._layout = null;
        _this._options = options;
        _this._render();
        // 外部（SDK）同步广播状态：打开 / 关闭面板，不再向外派发
        _this.on(EVENTS.broadcastPanelChange, function(active) {
            if (_this.active === active) return;
            _this._syncing = true;
            try {
                if (active) {
                    _this._getPanel().open = true;
                } else {
                    var _this__panel;
                    (_this__panel = _this._panel) == null ? void 0 : _this__panel.close();
                }
                _this._setActive(active);
            } finally{
                _this._syncing = false;
            }
        });
        if (options.sdkType === 'base') {
            _this.$container.style.removeProperty('display');
        } else {
            _this.$container.style.display = 'none';
        }
        // 移动端全屏或旋转：重置面板的挂载节点和位置
        // 移动端非全屏挂 body、底部弹出；全屏挂播放器窗口、右侧弹出（PC 始终挂播放器窗口、右侧弹出）
        _this._isCurrentFullscreen = !!((_options_props = options.props) == null ? void 0 : _options_props.isCurrentFullscreen);
        _this.on(EVENTS.fullscreenChange, function(info) {
            _this._isCurrentFullscreen = !!(info == null ? void 0 : info.isCurrentFullscreen);
            _this._syncPanelLayout();
        });
        _this.on(EVENTS.orientationChange, function() {
            return _this._syncPanelLayout();
        });
        return _this;
    }
    var _proto = Broadcast.prototype;
    /**
   * 更新控件配置：播放地址 / 鉴权变化后更新面板的设备与鉴权信息
   */ _proto.updateOptions = function updateOptions(options) {
        if (options === void 0) options = {};
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$a(options)) !== 'object' || !this.$container) return;
        Control.prototype.updateOptions.call(this, options);
        this._options = _extends$i({}, this._options, options);
        if (options.sdkType !== undefined) {
            if (options.sdkType === 'base') {
                this.$container.style.removeProperty('display');
            } else {
                this.$container.style.display = 'none';
            }
        }
        if (!this._panel) return;
        var panelPatch = {};
        [
            'accessToken',
            'token',
            'channelNo',
            'deviceSerial',
            'env'
        ].forEach(function(key) {
            if (key in options) panelPatch[key] = options[key];
        });
        if (Object.keys(panelPatch).length) {
            this._panel.updateOptions(panelPatch);
        }
    };
    /**
   * 按当前端与全屏状态计算面板布局
   */ _proto._resolveLayout = function _resolveLayout() {
        var rootContainer = this._options.rootContainer || document.body;
        if (!Utils.isMobile) return {
            container: rootContainer,
            placement: 'right'
        };
        if (this._isCurrentFullscreen) return {
            container: rootContainer,
            placement: 'right',
            width: MOBILE_FULLSCREEN_PANEL_WIDTH$2
        };
        return {
            container: document.body,
            placement: 'bottom',
            height: MOBILE_PANEL_HEIGHT$2
        };
    };
    /**
   * 把布局应用到面板：挂载节点交给 Drawer 的 `getContainer`（每次打开时解析），方向 / 尺寸需重建 DOM。
   * 面板打开中布局变化时先关再开，让面板挂到新节点上（会取消进行中的录音，开合不向外派发）。
   */ _proto._syncPanelLayout = function _syncPanelLayout() {
        var panel = this._panel;
        if (!panel) return; // 面板首次打开时才创建，创建时会按当前布局应用
        var layout = this._resolveLayout();
        var prev = this._layout;
        if (prev && prev.container === layout.container && prev.placement === layout.placement && prev.width === layout.width && prev.height === layout.height) return;
        var wasOpen = panel.open;
        this._syncing = true;
        try {
            if (wasOpen) panel.open = false;
            this._applyLayout(panel, layout);
            if (wasOpen) panel.open = true;
        } finally{
            this._syncing = false;
        }
    };
    /**
   * 应用布局（不处理开合）
   */ _proto._applyLayout = function _applyLayout(panel, layout) {
        var _this = this;
        panel.options.getContainer = function() {
            return _this._resolveLayout().container;
        };
        var sizeKey = layout.placement === 'left' || layout.placement === 'right' ? 'width' : 'height';
        var size = layout[sizeKey];
        var changed = {};
        if (panel.options.placement !== layout.placement) changed.placement = layout.placement;
        // 未指定尺寸时沿用面板默认值
        if (size !== undefined && panel.options[sizeKey] !== size) changed[sizeKey] = size;
        if (Object.keys(changed).length) updateDrawerLayout(panel, changed);
        this._layout = layout;
    };
    _proto._render = function _render() {
        var _this_locale;
        // 控件销毁后 $container 已被置空
        if (!this.$container) return;
        this.$container.innerHTML = IconComponents.broadcast({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_BROADCAST
        });
    };
    /**
   * 创建（或取已创建的）云广播面板
   */ _proto._getPanel = function _getPanel() {
        var _this = this;
        if (this._panel) return this._panel;
        var _this__options = this._options, onVoiceListChange = _this__options.onVoiceListChange, onApiResult = _this__options.onApiResult; _this__options.onRequestSendVoice; _this__options.onRequestSendVoiceOnce; var onVoiceRecorded = _this__options.onVoiceRecorded, onRecordStart = _this__options.onRecordStart, onRecordStop = _this__options.onRecordStop, onRecordComplete = _this__options.onRecordComplete, onError = _this__options.onError;
        var layout = this._resolveLayout();
        var panelOptions = {
            deviceSerial: this._options.deviceSerial,
            channelNo: this._options.channelNo,
            accessToken: this._options.accessToken,
            token: this._options.token,
            env: this._options.env,
            language: this._options.language === 'en' ? 'en' : 'zh',
            isMobile: Utils.isMobile,
            direction: layout.placement,
            onVoiceRecorded: function onVoiceRecorded1(data) {
                _this.emit(EVENTS.control.broadcastVoiceRecorded, data);
                onVoiceRecorded == null ? void 0 : onVoiceRecorded(data);
            },
            onRecordStart: function onRecordStart1() {
                _this.emit(EVENTS.control.broadcastRecordStart);
                onRecordStart == null ? void 0 : onRecordStart();
            },
            onRecordStop: function onRecordStop1() {
                _this.emit(EVENTS.control.broadcastRecordStop);
                onRecordStop == null ? void 0 : onRecordStop();
            },
            onRecordComplete: function onRecordComplete1(voiceFile) {
                _this.emit(EVENTS.control.broadcastRecordComplete, voiceFile);
                onRecordComplete == null ? void 0 : onRecordComplete(voiceFile);
            },
            onError: onError,
            onOpen: function onOpen() {
                return _this._setActive(true);
            },
            onClose: function onClose() {
                return _this._setActive(false);
            },
            onVoiceListChange: function onVoiceListChange1(list) {
                _this.emit(EVENTS.control.broadcastVoiceListChange, list);
                onVoiceListChange == null ? void 0 : onVoiceListChange(list);
            },
            onApiResult: function onApiResult1(result) {
                _this.emit(EVENTS.control.broadcastApiResult, result);
                onApiResult == null ? void 0 : onApiResult(result);
            }
        };
        // 初始挂载节点按当前布局；之后每次打开由 getContainer 解析（全屏 / 旋转后会变）
        this._panel = new BroadcastPanel(layout.container, panelOptions);
        this._applyLayout(this._panel, layout);
        return this._panel;
    };
    /**
   * 同步激活态；状态变化且不是外部同步时向外派发并回调
   */ _proto._setActive = function _setActive(active) {
        var _this__options_onChange, _this__options;
        if (this.active === active) return;
        this.active = active;
        this._render();
        if (this._syncing) return;
        this.emit(EVENTS.control.broadcastPanelChange, active);
        (_this__options = this._options) == null ? void 0 : (_this__options_onChange = _this__options.onChange) == null ? void 0 : _this__options_onChange.call(_this__options, active);
    };
    _proto.reset = function reset(hide) {
        if (this.active) {
            var _this__panel;
            // 先改状态再关面板，onClose 回调里 _setActive 不会重复派发
            this.active = false;
            (_this__panel = this._panel) == null ? void 0 : _this__panel.close();
            this._render();
            this.emit(EVENTS.control.broadcastPanelChange, false);
            Control.prototype.reset.call(this, hide);
        }
    };
    /**
   * 销毁语音广播控件：面板销毁会释放麦克风、取消请求、移除 DOM
   */ _proto.destroy = function destroy() {
        var _this__panel;
        if (this.active) {
            this.reset();
        }
        (_this__panel = this._panel) == null ? void 0 : _this__panel.destroy();
        this._panel = null;
        Control.prototype.destroy.call(this);
    };
    /**
   * 点击 Control 会触发：打开 / 关闭云广播面板（打开时没有语音列表会自动查询）
   */ _proto._onControlClick = function _onControlClick(e) {
        var _this = this, _superprop_get__onControlClick = function _superprop_get__onControlClick() {
            return Control.prototype._onControlClick;
        };
        return _async_to_generator$6(function() {
            var panel;
            return _ts_generator$6(this, function(_state) {
                _superprop_get__onControlClick().call(_this, e);
                panel = this._getPanel();
                panel.open = !this.active;
                // 面板开合会经 onOpen / onClose 回调同步；这里兜底一次，状态已一致时不会重复派发
                this._setActive(panel.open);
                return [
                    2
                ];
            });
        }).call(this);
    };
    return Broadcast;
}(Control);
/** 语音广播是实时上行通道，只有直播场景有意义（另需 `sdkType === 'base'`，见构造函数） */ Broadcast.supportedPlayTypes = [
    'live'
];

function asyncGeneratorStep$5(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator$5(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep$5(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep$5(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _defineProperties$2(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$2(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$2(Constructor.prototype, protoProps);
    return Constructor;
}
function _extends$h() {
    _extends$h = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$h.apply(this, arguments);
}
function _inherits$h(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$h(subClass, superClass);
}
function _set_prototype_of$h(o, p) {
    _set_prototype_of$h = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$h(o, p);
}
function _ts_generator$5(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
function _type_of$9(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/** 面板未拿到 `env.domain` 时的默认开放平台地址，与主题 services 默认值保持一致 */ var DEFAULT_BASE_URL = 'https://open.ys7.com';
/** 移动端非全屏：挂 body，底部弹出 */ var MOBILE_PANEL_HEIGHT$1 = '60%';
/** 移动端全屏：挂播放器窗口，右侧弹出（窗口已横屏） */ var MOBILE_FULLSCREEN_PANEL_WIDTH$1 = '50%';
/** 面板默认尺寸，与 `@ezuikit/control-aichat` 保持一致 */ var DEFAULT_PANEL_WIDTH$1 = 375;
var DEFAULT_PANEL_HEIGHT$1 = 512;
/**
 * 面板自身的事件 → 控件事件
 *
 * 事件名取自 `@ezuikit/control-aichat` 的 `AIChat.EVENTS`，这里改用字面量，
 * 避免对面板实现产生类型依赖（面板只保证运行时派发这些事件）。
 */ var PANEL_FORWARD_EVENTS = [
    [
        'messageSent',
        EVENTS.control.aichatMessageSent
    ],
    [
        'quickAction',
        EVENTS.control.aichatQuickAction
    ],
    [
        'viewAll',
        EVENTS.control.aichatViewAll
    ],
    [
        'videoPlay',
        EVENTS.control.aichatVideoPlay
    ],
    [
        'upgradeService',
        EVENTS.control.aichatUpgradeService
    ],
    [
        'error',
        EVENTS.control.aichatError
    ]
];
/**
 * 业务可通过 `aiChatOptions` 透传给面板的字段
 *
 * 主题已接管的 `container` / `language` / `isMobile` / 鉴权字段仍允许覆盖（与 SDK 旧行为一致），
 * 因此一并列出。
 */ var PANEL_OPTION_KEYS = [
    'language',
    'isMobile',
    'deviceSerial',
    'channelNo',
    'accessToken',
    'baseURL',
    'initialMessages',
    'suggestedQueries',
    'isAICloudEnabled',
    'onUpgradeService'
];
/**
 * AI 对话框控件
 *
 * 按钮控件，并代为创建 / 管理 AI 对话面板（`@ezuikit/control-aichat`）：
 * - 面板首次打开时才创建，避免未使用的页面提前挂载 DOM 与请求推荐内容；
 * - 点击按钮在「开 / 关」之间切换并派发 `Control.aichatChange`；
 * - 外部 `EVENTS.aichatChange` 同步面板开合（不回派事件、不调用 `onChange`）；
 * - 面板内部的业务事件转发为 `Control.aichat*` 事件。
 *
 * 面板配置可由 SDK 通过 {@link setPanelOptions} 下发（如 `isAICloudEnabled` / `onUpgradeService`），
 * 面板创建后再下发会同步到面板的 `updateOptions`。
 *
 * @category Control
 */ var AIChat = /*#__PURE__*/ function(Control) {
    _inherits$h(AIChat, Control);
    function AIChat(options) {
        var _this;
        var _options_props;
        _this = Control.call(this, _extends$h({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'aichat'
        })) || this, /** AI 对话面板，首次打开时才创建 */ _this._panel = null, /** SDK 下发的面板配置，创建时合并，创建后直接同步给面板 */ _this._panelOptions = {}, /** 开合由控件自身驱动期间不回派事件，避免事件回环 */ _this._syncing = false, /** 播放器窗口是否全屏（移动端为模拟全屏，窗口旋转横屏） */ _this._isCurrentFullscreen = false, /** 面板当前应用的布局，用来判断全屏 / 旋转后是否需要重建 */ _this._layout = null;
        _this._options = options;
        _this._render();
        // 外部（SDK）同步面板状态：打开 / 关闭面板，不再向外派发
        _this.on(EVENTS.aichatChange, function(active) {
            if (_this.active === active) return;
            _this._togglePanel(active);
            _this.active = active;
            _this._render();
        });
        // 移动端全屏或旋转：重置面板的挂载节点和位置
        // 移动端非全屏挂 body、底部弹出；全屏挂播放器窗口、右侧弹出（PC 始终挂播放器窗口、右侧弹出）
        _this._isCurrentFullscreen = !!((_options_props = options.props) == null ? void 0 : _options_props.isCurrentFullscreen);
        _this.on(EVENTS.fullscreenChange, function(info) {
            _this._isCurrentFullscreen = !!(info == null ? void 0 : info.isCurrentFullscreen);
            _this._syncPanelLayout();
        });
        _this.on(EVENTS.orientationChange, function() {
            return _this._syncPanelLayout();
        });
        _this._updateVisible();
        return _this;
    }
    var _proto = AIChat.prototype;
    /**
   * 打开 AI 对话框（面板不存在时创建）
   */ _proto.open = function open() {
        // 控件销毁后 $container 已被置空，不再创建面板 / 渲染
        if (!this.$container) return;
        if (this.active) return;
        this._togglePanel(true);
        this._setActive(true);
    };
    /**
   * 关闭 AI 对话框
   */ _proto.close = function close() {
        if (!this.active) return;
        this._togglePanel(false);
        this._setActive(false);
    };
    /**
   * 下发面板配置（`isAICloudEnabled` / `onUpgradeService` / 业务覆盖项等）
   *
   * 面板未创建时只记录，创建时合并；已创建时同步给面板。
   * @param options 面板配置
   */ _proto.setPanelOptions = function setPanelOptions(options) {
        if (options === void 0) options = {};
        var _this__panel_updateOptions, _this__panel;
        this._panelOptions = _extends$h({}, this._panelOptions, options);
        (_this__panel = this._panel) == null ? void 0 : (_this__panel_updateOptions = _this__panel.updateOptions) == null ? void 0 : _this__panel_updateOptions.call(_this__panel, options);
    };
    /**
   * 更新控件配置：播放地址 / 鉴权信息变化后重新判断按钮显示条件，
   * 并在面板已创建时同步设备与鉴权配置
   * @param options 控件配置增量
   */ _proto.updateOptions = function updateOptions(options) {
        if (options === void 0) options = {};
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$9(options)) !== 'object') return;
        this._options = _extends$h({}, this._options, options);
        Control.prototype.updateOptions.call(this, options);
        this._updateVisible();
        this._syncPanelServiceOptions(options);
    };
    /**
   * 把运行期变化的设备 / 鉴权配置同步给已创建的面板
   */ _proto._syncPanelServiceOptions = function _syncPanelServiceOptions(options) {
        var _source_env;
        var panel = this._panel;
        if (!panel) return;
        var patch = {};
        var source = options;
        if ('accessToken' in source) patch.accessToken = source.accessToken;
        if ('deviceSerial' in source) patch.deviceSerial = source.deviceSerial;
        if ('channelNo' in source) patch.channelNo = source.channelNo;
        if ('env' in source) patch.baseURL = ((_source_env = source.env) == null ? void 0 : _source_env.domain) || DEFAULT_BASE_URL;
        if (Object.keys(patch).length) panel.updateOptions == null ? void 0 : panel.updateOptions.call(panel, patch);
    };
    /**
   * 面板是否需要显示：云存储回放（不含云录制）+ 基线 SDK
   */ _proto._visible = function _visible() {
        var _urlInfo_searchParams;
        var urlInfo = this._options.urlInfo;
        return (urlInfo == null ? void 0 : (_urlInfo_searchParams = urlInfo.searchParams) == null ? void 0 : _urlInfo_searchParams.busType) !== '7' && (urlInfo == null ? void 0 : urlInfo.recType) === 'cloud' && this._options.sdkType === 'base';
    };
    _proto._updateVisible = function _updateVisible() {
        // 控件销毁后 $container 已被置空
        if (!this.$container) return;
        if (this._visible()) {
            this.$container.style.removeProperty('display');
        } else {
            this.$container.style.display = 'none';
        }
    };
    /**
   * 从控件配置里挑出面板配置项（`aiChatOptions` 透传 + 主题注入的鉴权字段）
   */ _proto._pickPanelOptions = function _pickPanelOptions() {
        var source = this._options;
        return PANEL_OPTION_KEYS.reduce(function(acc, key) {
            if (source[key] !== undefined) acc[key] = source[key];
            return acc;
        }, {});
    };
    /**
   * 按当前端与全屏状态计算面板布局
   *
   * 与 Broadcast 保持一致：
   * - PC：挂播放器窗口，右侧弹出
   * - 移动端非全屏：挂 body，底部弹出，高度 60%
   * - 移动端全屏：挂播放器窗口（已横屏），右侧弹出，宽度 50%
   */ _proto._resolveLayout = function _resolveLayout() {
        var rootContainer = this._options.rootContainer || document.body;
        if (!Utils.isMobile) return {
            container: rootContainer,
            placement: 'right',
            width: DEFAULT_PANEL_WIDTH$1,
            height: DEFAULT_PANEL_HEIGHT$1
        };
        if (this._isCurrentFullscreen) return {
            container: rootContainer,
            placement: 'right',
            width: MOBILE_FULLSCREEN_PANEL_WIDTH$1,
            height: DEFAULT_PANEL_HEIGHT$1
        };
        return {
            container: document.body,
            placement: 'bottom',
            width: DEFAULT_PANEL_WIDTH$1,
            height: MOBILE_PANEL_HEIGHT$1
        };
    };
    /**
   * 全屏 / 旋转后同步面板布局：挂载节点交给 Drawer 的 `getContainer`（每次打开时解析），
   * 方向 / 尺寸通过面板的 `updateOptions` 重建 DOM；打开中先关再开，开合不向外派发
   */ _proto._syncPanelLayout = function _syncPanelLayout() {
        var panel = this._panel;
        if (!panel) return; // 面板首次打开时才创建，创建时会按当前布局应用
        var layout = this._resolveLayout();
        var prev = this._layout;
        if (prev && prev.container === layout.container && prev.placement === layout.placement && prev.width === layout.width && prev.height === layout.height) return;
        var wasOpen = panel.isOpen;
        this._syncing = true;
        try {
            if (wasOpen) panel.close();
            this._applyLayout(panel, layout);
            if (wasOpen) panel.open();
        } finally{
            this._syncing = false;
        }
    };
    /**
   * 应用布局（不处理开合）
   */ _proto._applyLayout = function _applyLayout(panel, layout) {
        var _this = this;
        var drawer = panel._drawer;
        if (drawer) {
            drawer.options.getContainer = function() {
                return _this._resolveLayout().container;
            };
        }
        var changed = {};
        if (panel.options.drawerPlacement !== layout.placement) changed.drawerPlacement = layout.placement;
        if (panel.options.drawerWidth !== layout.width) changed.drawerWidth = layout.width;
        if (panel.options.drawerHeight !== layout.height) changed.drawerHeight = layout.height;
        if (Object.keys(changed).length) panel.updateOptions(changed);
        this._layout = layout;
    };
    /**
   * 组装面板配置：主题默认值 → `aiChatOptions` 覆盖 → SDK 下发（优先级最高）
   */ _proto._buildPanelOptions = function _buildPanelOptions(layout) {
        if (layout === void 0) layout = this._resolveLayout();
        var _options_env;
        var options = this._options;
        var defaults = {
            container: layout.container,
            drawerPlacement: layout.placement,
            drawerWidth: layout.width,
            drawerHeight: layout.height,
            language: options.language === 'en' ? 'en' : 'zh',
            isMobile: Utils.isMobile,
            deviceSerial: options.deviceSerial,
            channelNo: options.channelNo,
            accessToken: options.accessToken,
            baseURL: ((_options_env = options.env) == null ? void 0 : _options_env.domain) || DEFAULT_BASE_URL,
            isAICloudEnabled: true
        };
        return _extends$h({}, defaults, this._pickPanelOptions(), this._panelOptions, {
            // 面板回调签名是 `() => void`，SDK 传入的是 `(data) => void`，运行时兼容
            onUpgradeService: this._panelOptions.onUpgradeService,
            // 位置与尺寸由主题按端 / 全屏状态统一管理，与 Broadcast 保持一致
            container: layout.container,
            drawerPlacement: layout.placement,
            drawerWidth: layout.width,
            drawerHeight: layout.height
        });
    };
    /**
   * 创建面板并绑定事件
   */ _proto._getPanel = function _getPanel() {
        var _this = this;
        if (this._panel) return this._panel;
        var layout = this._resolveLayout();
        var panel = new AIChatPanel(this._buildPanelOptions(layout));
        this._panel = panel;
        // 初始挂载节点按当前布局；之后每次打开由 getContainer 解析（全屏 / 旋转后会变）
        this._applyLayout(panel, layout);
        PANEL_FORWARD_EVENTS.forEach(function(param) {
            var from = param[0], to = param[1];
            panel.on(from, function(data) {
                return _this.emit(to, data);
            });
        });
        // 面板内部开合（关闭按钮 / 业务调用面板方法）→ 同步按钮状态；
        // 控件自身驱动的开合处于 `_syncing` 中，不再向外派发
        panel.on('open', function() {
            return _this._setActive(true);
        });
        panel.on('close', function() {
            return _this._setActive(false);
        });
        return panel;
    };
    /**
   * 打开 / 关闭面板（不处理按钮状态与事件）
   */ _proto._togglePanel = function _togglePanel(active) {
        this._syncing = true;
        try {
            if (active) {
                this._getPanel().open();
            } else {
                var _this__panel;
                (_this__panel = this._panel) == null ? void 0 : _this__panel.close();
            }
        } finally{
            this._syncing = false;
        }
    };
    /**
   * 同步激活态；状态变化且不是控件自身驱动时向外派发
   */ _proto._setActive = function _setActive(active) {
        if (this.active === active) return;
        this.active = active;
        this._render();
        if (this._syncing) return;
        this.emit(EVENTS.control.aichatChange, active);
    };
    _proto._render = function _render() {
        var _this_locale;
        // 控件销毁后 $container 已被置空
        if (!this.$container) return;
        this.$container.innerHTML = IconComponents.aiChat({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_AICHAT,
            line_id: 'ezpleyer___AI_CHAT_LINEAR_GRADIENT___' + '' + uuid()
        });
    };
    _proto.reset = function reset(hide) {
        if (this.active) {
            this._togglePanel(false);
            this.active = false;
            this._render();
            this.emit(EVENTS.control.aichatChange, false);
            Control.prototype.reset.call(this, hide);
        }
    };
    /**
   * 销毁AI对话框控件：面板销毁会移除 DOM、监听并释放请求
   */ _proto.destroy = function destroy() {
        var _this__panel;
        if (this.active) {
            this.reset();
        }
        (_this__panel = this._panel) == null ? void 0 : _this__panel.destroy();
        this._panel = null;
        Control.prototype.destroy.call(this);
    };
    /**
   * 点击 Control 会触发：打开 / 关闭 AI 对话框
   */ _proto._onControlClick = function _onControlClick(e) {
        var _this = this, _superprop_get__onControlClick = function _superprop_get__onControlClick() {
            return Control.prototype._onControlClick;
        };
        return _async_to_generator$5(function() {
            var _this__options_onChange, _this__options, active;
            return _ts_generator$5(this, function(_state) {
                _superprop_get__onControlClick().call(_this, e);
                active = !this.active;
                this._togglePanel(active);
                this.active = active;
                this._render();
                this.emit(EVENTS.control.aichatChange, active);
                (_this__options = this._options) == null ? void 0 : (_this__options_onChange = _this__options.onChange) == null ? void 0 : _this__options_onChange.call(_this__options, active);
                return [
                    2
                ];
            });
        }).call(this);
    };
    _create_class$2(AIChat, [
        {
            key: "panel",
            get: /**
   * 当前面板实例；未创建时返回 `null`
   */ function get() {
                return this._panel;
            }
        }
    ]);
    return AIChat;
}(Control);
/**
   * 只在云存储回放下可用。
   *
   * 这是全部控件里证据最强的一条：构造函数里已显式要求 `recType === 'cloud'`
   * 且排除 `busType === '7'`（云录制），不满足时直接 `display: none`。
   */ AIChat.supportedPlayTypes = [
    'cloudRec'
];

function _extends$g() {
    _extends$g = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$g.apply(this, arguments);
}
function _inherits$g(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$g(subClass, superClass);
}
function _set_prototype_of$g(o, p) {
    _set_prototype_of$g = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$g(o, p);
}
function _type_of$8(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/**
 * 直播按钮控件
 *
 * 点击切换到直播模式
 *
 * @category Control
 */ var Live = /*#__PURE__*/ function(Control) {
    _inherits$g(Live, Control);
    function Live(options) {
        var _this;
        var _this___options_props;
        _this = Control.call(this, _extends$g({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'live'
        })) || this;
        _this._options = options;
        _this._render();
        // H5 端不展示直播/回放切换按钮
        if (Utils.isMobile) {
            _this.$container.style.display = 'none';
        }
        // 初始化时根据当前播放模式确定激活状态
        _this._syncActiveByUrlInfo((_this___options_props = _this.__options.props) == null ? void 0 : _this___options_props.urlInfo);
        return _this;
    }
    var _proto = Live.prototype;
    /**
   * 根据 urlInfo 同步激活状态
   * 在初始化和播放地址切换后调用
   */ _proto._syncActiveByUrlInfo = function _syncActiveByUrlInfo(urlInfo) {
        var shouldBeActive = !!(urlInfo && urlInfo.type === 'live');
        this.active = shouldBeActive;
    };
    /**
   * 更新控件配置：播放地址变化后重新同步激活状态
   */ _proto.updateOptions = function updateOptions(options) {
        if (options === void 0) options = {};
        var _options_urlInfo;
        var _options_props;
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$8(options)) !== 'object') return;
        Control.prototype.updateOptions.call(this, options);
        this._options = _extends$g({}, this._options, options);
        var urlInfo = (_options_urlInfo = options.urlInfo) != null ? _options_urlInfo : (_options_props = options.props) == null ? void 0 : _options_props.urlInfo;
        if (urlInfo !== undefined) {
            this._syncActiveByUrlInfo(urlInfo);
        }
    };
    _proto._render = function _render() {
        var _this_locale;
        this.$container.innerHTML = IconComponents.live({
            title: ((_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_LIVE) || '直播'
        });
    };
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        Control.prototype.destroy.call(this);
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        var _this__options_onChange, _this__options;
        Control.prototype._onControlClick.call(this, e);
        // 已经是直播模式则不触发
        if (this.active) {
            return;
        }
        this.active = true;
        this.emit(EVENTS.control.liveChange);
        (_this__options = this._options) == null ? void 0 : (_this__options_onChange = _this__options.onChange) == null ? void 0 : _this__options_onChange.call(_this__options);
    };
    return Live;
}(Control);

function _extends$f() {
    _extends$f = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$f.apply(this, arguments);
}
function _inherits$f(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$f(subClass, superClass);
}
function _set_prototype_of$f(o, p) {
    _set_prototype_of$f = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$f(o, p);
}
function _type_of$7(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/** 判定「贴近边缘」的安全距离（CSS px），弹窗右边缘与播放器右侧的间距小于它就换对齐方式 */ var REC_DROPDOWN_EDGE_GAP = 10;
/**
 * 回放下拉控件
 *
 * 鼠标移入弹出气泡，展示云存储、云录制、本地回放三个选项
 *
 * @category Control
 */ var RecDropdown = /*#__PURE__*/ function(Control) {
    _inherits$f(RecDropdown, Control);
    function RecDropdown(options) {
        var _this;
        var _options_props, _this___options_props;
        _this = Control.call(this, _extends$f({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'rec-dropdown'
        })) || this;
        _this._options = Object.assign({
            list: [
                'rec',
                'cloudRec',
                'cloudRecord'
            ]
        }, options || {});
        // H5 端不展示直播/回放切换按钮
        if (Utils.isMobile) {
            _this.$container.style.display = 'none';
        }
        // 初始化时根据 urlInfo 确定当前回放类型和激活状态
        _this._recType = options.playType || ((_options_props = options.props) == null ? void 0 : _options_props.playType) || '';
        _this._syncActiveByUrlInfo((_this___options_props = _this.__options.props) == null ? void 0 : _this___options_props.urlInfo);
        _this._render();
        _this._initPicker();
        return _this;
    }
    var _proto = RecDropdown.prototype;
    /**
   * 根据 urlInfo 同步激活状态和回放类型
   * 在初始化和播放地址切换后调用
   */ _proto._syncActiveByUrlInfo = function _syncActiveByUrlInfo(urlInfo) {
        if (urlInfo && urlInfo.type === 'rec') {
            var _urlInfo_searchParams;
            this.active = true;
            if (urlInfo.recType === 'cloud' && ((_urlInfo_searchParams = urlInfo.searchParams) == null ? void 0 : _urlInfo_searchParams.busType) === '7') {
                this._recType = 'cloudRecord';
            } else if (urlInfo.recType === 'cloud') {
                this._recType = 'cloudRec';
            } else {
                this._recType = 'rec';
            }
            this._activeOption(this._recType);
            this._syncRootClass(this._recType);
        } else {
            var // 非回放地址时清除旧的高亮，避免切换到直播后仍残留上次回放类型的选中态
            _this__picker_$body, _this__picker;
            this.active = false;
            this._syncRootClass('');
            (_this__picker = this._picker) == null ? void 0 : (_this__picker_$body = _this__picker.$body) == null ? void 0 : _this__picker_$body.querySelectorAll("." + PREFIX_CLASS + "-rec-dropdown-item").forEach(function(item) {
                item.classList.remove("" + PREFIX_CLASS + "-active");
            });
        }
    };
    /**
   * 更新控件配置：播放地址变化后重新同步激活状态与当前回放类型
   */ _proto.updateOptions = function updateOptions(options) {
        if (options === void 0) options = {};
        var _options_urlInfo, _options_playType;
        var _options_props, _options_props1;
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$7(options)) !== 'object') return;
        Control.prototype.updateOptions.call(this, options);
        this._options = Object.assign({}, this._options, options);
        var urlInfo = (_options_urlInfo = options.urlInfo) != null ? _options_urlInfo : (_options_props = options.props) == null ? void 0 : _options_props.urlInfo;
        if (urlInfo !== undefined) {
            this._syncActiveByUrlInfo(urlInfo);
            return;
        }
        var playType = (_options_playType = options.playType) != null ? _options_playType : (_options_props1 = options.props) == null ? void 0 : _options_props1.playType;
        if (playType) {
            this._recType = playType;
            this._activeOption(this._recType);
        }
    };
    /**
   * 在根节点上同步当前回放类型的样式类名：`{PREFIX}-rec-type-{rec|cloudRec|cloudRecord}`
   * 先移除旧的 rec-type 类名再添加新的，传空串则只移除（非回放状态）。
   */ _proto._syncRootClass = function _syncRootClass(type) {
        var $root = this.__options.rootContainer;
        if (!($root == null ? void 0 : $root.classList)) return;
        var prefix = "" + PREFIX_CLASS + "-rec-type-";
        Array.from($root.classList).filter(function(name) {
            return name.startsWith(prefix);
        }).forEach(function(name) {
            return $root.classList.remove(name);
        });
        if (type) $root.classList.add("" + prefix + type);
    };
    _proto._render = function _render() {
        var _this__options_list, _this_locale;
        if (((_this__options_list = this._options.list) == null ? void 0 : _this__options_list.length) === 0) ;
        this.$container.innerHTML = IconComponents.recDropdown({
            title: ((_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_REC_DROPDOWN) || '回放'
        });
    };
    _proto._initPicker = function _initPicker() {
        var _this = this;
        this._picker = new Picker(this.$container, {
            getPopupContainer: function getPopupContainer() {
                return Utils.isMobile ? _this.__options.rootContainer : _this.$container;
            },
            trigger: Utils.isMobile ? 'click' : 'hover',
            isMobile: Utils.isMobile,
            wrapClassName: "" + PREFIX_CLASS + "-rec-dropdown-picker",
            placement: 'bottom',
            offset: [
                0,
                4
            ],
            onOpenChange: function onOpenChange(open) {
                // 打开时按控件在视口中的位置决定对齐方式。
                // 此时 picker 已把 $wrapperContent 设为 inline-flex（可测量宽度），
                // 而它内部的定位计算还在 requestAnimationFrame 里，改 placement 来得及生效。
                // 移动端不适用的判断放在 _adjustPlacement 内部，避免两处各管一半
                if (open) _this._adjustPlacement();
            }
        });
        this._picker.innerHTML(this._getPanelHTML());
        this._activeOption(this._recType);
        this._bindPanelEvents();
    };
    /**
   * 按控件在播放器实例窗口中的位置调整弹窗对齐方式
   *
   * 默认 `bottom` 是相对控件水平居中，弹窗比控件宽，控件靠近右边缘时弹窗会探出边界。
   * 这种情况改用 `br`（弹窗右边缘与控件右边缘对齐、向左展开），控件本身在边界内，
   * 因此右侧一定不会溢出。
   *
   * 边界取的是**播放器实例窗口**（`rootContainer`）而非浏览器窗口：播放器通常只占页面一部分，
   * 弹窗一旦超出播放器就会画到播放器外面去，按浏览器窗口判断会漏掉这种情况。
   * 拿不到 `rootContainer` 时退回按浏览器窗口判断。
   *
   * 每次打开都重新判断：resize、全屏切换、控件栏溢出收纳都会改变控件的相对位置，
   * 一次性设定会在位置变化后失效。
   */ _proto._adjustPlacement = function _adjustPlacement() {
        var _this__picker;
        // 移动端 placement 不生效（弹窗固定在窗口底部铺满）
        if (Utils.isMobile) return;
        if (!this.$container || !((_this__picker = this._picker) == null ? void 0 : _this__picker.$wrapperContent)) return;
        var panelWidth = this._picker.$wrapperContent.getBoundingClientRect().width;
        // 还没渲染出宽度，无法判断，保持当前对齐方式
        if (!panelWidth) return;
        var containerRect = this.$container.getBoundingClientRect();
        var $root = this.__options.rootContainer;
        var boundaryRight = ($root == null ? void 0 : $root.getBoundingClientRect) ? $root.getBoundingClientRect().right : window.innerWidth;
        // 居中对齐时弹窗的右边缘位置
        var centeredRight = Math.ceil(containerRect.left + (containerRect.width + panelWidth) / 2);
        var willOverflowRight = centeredRight > boundaryRight - REC_DROPDOWN_EDGE_GAP;
        if (willOverflowRight) {
            this._picker.$wrapperContent.classList.add('epicker-br');
        } else {
            this._picker.$wrapperContent.classList.remove('epicker-br');
        }
        this._picker.setPlacement(willOverflowRight ? 'br' : 'bottom');
    };
    _proto._getPanelHTML = function _getPanelHTML() {
        var _this_locale, _this_locale1, _this_locale2;
        var cloudRecLabel = ((_this_locale = this.locale) == null ? void 0 : _this_locale.REC_DROPDOWN_CLOUD_REC) || '云存储';
        var cloudRecordLabel = ((_this_locale1 = this.locale) == null ? void 0 : _this_locale1.REC_DROPDOWN_CLOUD_RECORD) || '云录制';
        var localRecLabel = ((_this_locale2 = this.locale) == null ? void 0 : _this_locale2.REC_DROPDOWN_LOCAL_REC) || '本地回放';
        return '<div class="' + PREFIX_CLASS + '-rec-dropdown-panel">\n      <ul class="' + PREFIX_CLASS + '-rec-dropdown-list">\n        ' + (this._options.list.includes('cloudRec') ? '<li class="' + PREFIX_CLASS + '-rec-dropdown-item" data-type="cloudRec">\n          <span>' + cloudRecLabel + "</span>\n        </li>" : '') + "\n        " + (this._options.list.includes('cloudRecord') ? '<li class="' + PREFIX_CLASS + '-rec-dropdown-item" data-type="cloudRecord">\n          <span>' + cloudRecordLabel + "</span>\n        </li>" : '') + "\n        " + (this._options.list.includes('rec') ? '        <li class="' + PREFIX_CLASS + '-rec-dropdown-item" data-type="rec">\n          <span>' + localRecLabel + "</span>\n        </li>" : '') + "\n      </ul>\n    </div>";
    };
    _proto._bindPanelEvents = function _bindPanelEvents() {
        var _this = this;
        this._delegation = delegate(this._picker.$body, "." + PREFIX_CLASS + "-rec-dropdown-item", 'click', function(e) {
            e.stopPropagation();
            var type = e.delegateTarget.getAttribute('data-type');
            if (type) {
                var _this__options_onChange, _this__options;
                _this._recType = type;
                _this._activeOption(type);
                _this._syncRootClass(type);
                // 设置自身为激活状态
                _this.active = true;
                _this.emit(EVENTS.control.recDropdownChange, type);
                (_this__options = _this._options) == null ? void 0 : (_this__options_onChange = _this__options.onChange) == null ? void 0 : _this__options_onChange.call(_this__options, type);
                _this._picker.open = false;
            }
        });
    };
    _proto._activeOption = function _activeOption(type) {
        var _this__picker;
        if (!this._options.list.includes(type)) {
            return;
        }
        if ((_this__picker = this._picker) == null ? void 0 : _this__picker.$body) {
            var items = this._picker.$body.querySelectorAll("." + PREFIX_CLASS + "-rec-dropdown-item");
            items.forEach(function(item) {
                item.classList.remove("" + PREFIX_CLASS + "-active");
            });
            var target = this._picker.$body.querySelector("." + PREFIX_CLASS + '-rec-dropdown-item[data-type="' + type + '"]');
            target == null ? void 0 : target.classList.add("" + PREFIX_CLASS + "-active");
        }
    };
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        var _this__delegation_destroy, _this__delegation;
        this._syncRootClass('');
        (_this__delegation = this._delegation) == null ? void 0 : (_this__delegation_destroy = _this__delegation.destroy) == null ? void 0 : _this__delegation_destroy.call(_this__delegation);
        this._delegation = null;
        if (this._picker) {
            this._picker.destroy();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this._picker = null;
        }
        Control.prototype.destroy.call(this);
    };
    /**
   * 点击 Control 会触发（移动端 click 触发 picker）
   */ // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _proto._onControlClick = function _onControlClick(_e) {
    // picker 自行处理 click/hover，这里不额外处理
    };
    return RecDropdown;
}(Control);

function _extends$e() {
    _extends$e = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$e.apply(this, arguments);
}
function _inherits$e(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$e(subClass, superClass);
}
function _set_prototype_of$e(o, p) {
    _set_prototype_of$e = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$e(o, p);
}
function _type_of$6(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/** 移动端非全屏：挂 body，底部弹出 */ var MOBILE_PANEL_HEIGHT = '60%';
/** 移动端全屏：挂播放器窗口，右侧弹出（窗口已横屏） */ var MOBILE_FULLSCREEN_PANEL_WIDTH = '50%';
/** 面板默认尺寸，与 `@ezuikit/control-rec-list-modal` 保持一致 */ var DEFAULT_PANEL_WIDTH = 260;
var DEFAULT_PANEL_HEIGHT = 490;
/**
 * 录像列表按钮控件
 *
 * 点击切换录像列表面板的展示/隐藏状态
 *
 * @category Control
 */ var RecList = /*#__PURE__*/ function(Control) {
    _inherits$e(RecList, Control);
    function RecList(options) {
        var _this;
        var _this__options_props, _this__options, _options_props, _this_locale;
        // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
        _this = Control.call(this, _extends$e({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'rec-list'
        })) || this, _this._panelOpen = false, _this.records = [], /** 布局同步（关 / 开面板）期间不向外派发事件、不回调业务 onClose */ _this._syncing = false, /** 播放器窗口是否全屏（移动端为模拟全屏，窗口旋转横屏） */ _this._isCurrentFullscreen = false;
        _this._options = options;
        _this.records = ((_this__options = _this._options) == null ? void 0 : (_this__options_props = _this__options.props) == null ? void 0 : _this__options_props.recordList) || [];
        _this._render();
        _this._isCurrentFullscreen = !!((_options_props = options.props) == null ? void 0 : _options_props.isCurrentFullscreen);
        _this._layout = _this._resolveLayout();
        _this._modal = new RecListModal(_this._layout.container, _extends$e({
            showMask: false,
            title: (_this_locale = _this.locale) == null ? void 0 : _this_locale.BTN_REC_LIST_TITLE
        }, options, {
            placement: _this._layout.placement,
            width: _this._layout.width,
            height: _this._layout.height,
            getContainer: function getContainer() {
                return _this._resolveLayout().container;
            },
            showEventFilter: false,
            showCardTypeIcon: false,
            sections: [],
            onCardClick: function onCardClick(section, index, sections) {
                _this.emit(EVENTS.control.recListCardClick, section, index, sections);
            },
            onClose: function onClose() {
                var _this__options_onClose, _this__options;
                if (_this._syncing) return;
                _this._panelOpen = false;
                _this.active = false;
                _this.emit(EVENTS.control.recListChange, false);
                (_this__options = _this._options) == null ? void 0 : (_this__options_onClose = _this__options.onClose) == null ? void 0 : _this__options_onClose.call(_this__options);
            }
        }));
        // 移动端全屏或旋转：重置面板的挂载节点和位置
        // 移动端非全屏挂 body、底部弹出；全屏挂播放器窗口、右侧弹出（PC 始终挂播放器窗口、右侧弹出）
        _this.on(EVENTS.fullscreenChange, function(info) {
            _this._isCurrentFullscreen = !!(info == null ? void 0 : info.isCurrentFullscreen);
            _this._syncPanelLayout();
        });
        _this.on(EVENTS.orientationChange, function() {
            return _this._syncPanelLayout();
        });
        _this.on(EVENTS.setAllDayRecTimes, function(records) {
            var _this__options_props_urlInfo, _this__options_props, _this__options, // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            _this__modal;
            _this.disabled = records.length === 0;
            _this.records = records;
            if ((_this__options = _this._options) == null ? void 0 : (_this__options_props = _this__options.props) == null ? void 0 : (_this__options_props_urlInfo = _this__options_props.urlInfo) == null ? void 0 : _this__options_props_urlInfo.validateCode) {
                _this.records = records.map(function(item) {
                    var _this__options_props_urlInfo, _this__options_props, _this__options;
                    return _extends$e({}, item, {
                        // 加密图片的地址是有时效的
                        coverPic: item.coverPic ? item.coverPic + "&decodekey=" + ((_this__options = _this._options) == null ? void 0 : (_this__options_props = _this__options.props) == null ? void 0 : (_this__options_props_urlInfo = _this__options_props.urlInfo) == null ? void 0 : _this__options_props_urlInfo.validateCode) : ''
                    });
                });
            }
            (_this__modal = _this._modal) == null ? void 0 : _this__modal.setSections(_this.records);
        // this._modal?.showEventFilter(this._options.showEventFilter ?? true);
        });
        _this.on(EVENTS.getOSDTime, function(time) {
            if (time) {
                var _this__modal_setActiveTime, _this__modal;
                var _currentTime = time;
                (_this__modal = _this._modal) == null ? void 0 : (_this__modal_setActiveTime = _this__modal.setActiveTime) == null ? void 0 : _this__modal_setActiveTime.call(_this__modal, _currentTime);
            }
        });
        _this.on('TimeLine.onSectionIconClick', function(result) {
            var // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            _this__modal;
            var list = _this.records.slice(result.index || 0, result.index + result.count);
            (_this__modal = _this._modal) == null ? void 0 : _this__modal.setSections(list);
            // this._modal?.showEventFilter(false);
            if (_this._modal) _this._modal.open = true;
        });
        _this.on(EVENTS.recListChange, function(open) {
            _this._panelOpen = open;
            _this.active = open;
        });
        return _this;
    }
    var _proto = RecList.prototype;
    /**
   * 更新控件配置：播放地址变化后更新 `props.urlInfo`（后续片段封面拼接新的 decodekey）
   */ _proto.updateOptions = function updateOptions(options) {
        if (options === void 0) options = {};
        var _options_props;
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$6(options)) !== 'object') return;
        Control.prototype.updateOptions.call(this, options);
        var next = _extends$e({}, this._options, options);
        if (options.props) {
            next.props = _extends$e({}, this._options.props || {}, options.props);
        }
        if (options.urlInfo !== undefined && !((_options_props = options.props) == null ? void 0 : _options_props.urlInfo)) {
            var props = _extends$e({}, next.props || {}, {
                urlInfo: options.urlInfo
            });
            next.props = props;
        }
        this._options = next;
    };
    /**
   * 按当前端与全屏状态计算面板布局
   *
   * 与 Broadcast 保持一致：
   * - PC：挂播放器窗口，右侧弹出
   * - 移动端非全屏：挂 body，底部弹出，高度 60%
   * - 移动端全屏：挂播放器窗口（已横屏），右侧弹出，宽度 50%
   */ _proto._resolveLayout = function _resolveLayout() {
        var rootContainer = this._options.rootContainer || document.body;
        if (!Utils.isMobile) return {
            container: rootContainer,
            placement: 'right',
            width: DEFAULT_PANEL_WIDTH,
            height: DEFAULT_PANEL_HEIGHT
        };
        if (this._isCurrentFullscreen) return {
            container: rootContainer,
            placement: 'right',
            width: MOBILE_FULLSCREEN_PANEL_WIDTH,
            height: DEFAULT_PANEL_HEIGHT
        };
        return {
            container: document.body,
            placement: 'bottom',
            width: DEFAULT_PANEL_WIDTH,
            height: MOBILE_PANEL_HEIGHT
        };
    };
    /**
   * 全屏 / 旋转后同步面板布局：挂载节点交给 Drawer 的 `getContainer`（每次打开时解析），
   * 方向 / 尺寸通过 `updateOptions` 重建 DOM；打开中先关再开，开合不向外派发
   */ _proto._syncPanelLayout = function _syncPanelLayout() {
        var modal = this._modal;
        if (!modal) return;
        var layout = this._resolveLayout();
        var prev = this._layout;
        if (prev && prev.container === layout.container && prev.placement === layout.placement && prev.width === layout.width && prev.height === layout.height) return;
        var wasOpen = modal.open;
        this._syncing = true;
        try {
            if (wasOpen) modal.open = false;
            this._applyLayout(modal, layout);
            if (wasOpen) modal.open = true;
        } finally{
            this._syncing = false;
        }
    };
    /**
   * 应用布局（不处理开合）
   */ _proto._applyLayout = function _applyLayout(modal, layout) {
        var _this = this;
        modal.options.getContainer = function() {
            return _this._resolveLayout().container;
        };
        var changed = {};
        if (modal.options.placement !== layout.placement) changed.placement = layout.placement;
        if (modal.options.width !== layout.width) changed.width = layout.width;
        if (modal.options.height !== layout.height) changed.height = layout.height;
        if (Object.keys(changed).length) modal.updateOptions(changed);
        this._layout = layout;
    };
    _proto._render = function _render() {
        var _this_locale;
        this.$container.innerHTML = IconComponents.recList({
            title: ((_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_REC_LIST_TITLE) || '录像列表'
        });
    };
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        if (this._panelOpen) {
            this.emit(EVENTS.control.recListChange, false);
        }
        if (this._modal) {
            this._modal.destroy();
            this._modal = null;
        }
        Control.prototype.destroy.call(this);
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        Control.prototype._onControlClick.call(this, e);
        this._panelOpen = !this._panelOpen;
        this.active = this._panelOpen;
        if (this.active) {
            var // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            _this__modal;
            (_this__modal = this._modal) == null ? void 0 : _this__modal.setSections(this.records);
            // this._modal?.showEventFilter(this._options.showEventFilter ?? true);
            if (this._modal) this._modal.open = true;
        } else {
            if (this._modal) this._modal.open = false;
        }
        this.emit(EVENTS.control.recListChange, this._panelOpen);
    };
    return RecList;
}(Control);
/**
   * 录像片段列表，只对回放有意义。
   *
   * 依据是内置模板分布（仅 pcRec 含 `recList`）与语义。若后续确认本地卡回放
   * 没有片段列表接口，把 `'rec'` 去掉即可。
   */ RecList.supportedPlayTypes = [
    'rec',
    'cloudRec',
    'cloudRecord'
];

function _extends$d() {
    _extends$d = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$d.apply(this, arguments);
}
function _inherits$d(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$d(subClass, superClass);
}
function _set_prototype_of$d(o, p) {
    _set_prototype_of$d = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$d(o, p);
}
/**
 * 告警消息按钮控件
 *
 * 点击弹出告警消息列表弹窗（纯触发按钮，无激活状态）
 *
 * @category Control
 */ var AlarmMessage = /*#__PURE__*/ function(Control) {
    _inherits$d(AlarmMessage, Control);
    function AlarmMessage(options) {
        var _this;
        _this = Control.call(this, _extends$d({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'alarm-message'
        })) || this, _this._panelOpen = false;
        _this._options = options;
        _this._render();
        _this.on(EVENTS.alarmMessageChange, function(open) {
            _this._panelOpen = open;
        });
        return _this;
    }
    var _proto = AlarmMessage.prototype;
    _proto._render = function _render() {
        var _this_locale;
        this.$container.innerHTML = IconComponents.alarmMessage({
            title: ((_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_ALARM_MESSAGE) || '消息'
        });
    };
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        if (this._panelOpen) {
            this.emit(EVENTS.control.alarmMessageChange, false);
        }
        Control.prototype.destroy.call(this);
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        var _this__options_onChange, _this__options;
        Control.prototype._onControlClick.call(this, e);
        this._panelOpen = !this._panelOpen;
        this.emit(EVENTS.control.alarmMessageChange, this._panelOpen);
        (_this__options = this._options) == null ? void 0 : (_this__options_onChange = _this__options.onChange) == null ? void 0 : _this__options_onChange.call(_this__options, this._panelOpen);
    };
    return AlarmMessage;
}(Control);

function _defineProperties$1(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class$1(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties$1(Constructor.prototype, protoProps);
    return Constructor;
}
function _extends$c() {
    _extends$c = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$c.apply(this, arguments);
}
function _inherits$c(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$c(subClass, superClass);
}
function _set_prototype_of$c(o, p) {
    _set_prototype_of$c = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$c(o, p);
}
function _type_of$5(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
var SELECT_DEFAULT_OPTIONS = {
    fieldNames: {
        label: 'label',
        value: 'value'
    },
    // label 可能来自内核下发的列表，内置实现必须转义
    renderLabel: function renderLabel(label) {
        return "<span>" + utilsTools.escapeHtml(label) + "</span>";
    },
    onChange: function onChange() {},
    onOpenChange: function onOpenChange() {}
};
/**
 * 选择器切换 (支持PC/Mobile)
 * @category Control
 * @example
 * ```ts
 * new Select({
 *   title: '清晰度',
 *   list: [
 *     {
 *       label: '高清',
 *       value: 'hd',
 *       streamTypeIn: 1,
 *     },
 *     {
 *       label: '超清',
 *       value: 'super',
 *       streamTypeIn: 2,
 *     }
 *   ],
 *   value: 'hd',
 *   onChange: (value, item) => {
 *     console.log('选择了', value, item);
 *   }
 * })
 *
 * // 如果想扩展 Select 组件，可以继承 Select 组件
 * // 例如清晰度切换组件
 * class Definition extends Select {
 *    options: DefinitionOptions;
 *    constructor(options: DefinitionOptions) {
 *      super({
 *        ...options,
 *        fieldNames: {  label: 'name',  value: 'level',},
 *        title: options?.locale?.definition,
 *        controlType: 'button',
 *        classNameSuffix: 'definition',
 *        onChange: (value: SelectItem['value'], item) => {
 *            options?.onChange?.(value, item);
 *            this.emit(EVENTS.control.definitionChange, value, item);
 *        },
 *        onOpenChange: (open: boolean, value: SelectItem['value'], item) => {
 *          options?.onOpenChange?.(open, value, item);
 *         this.emit(EVENTS.control.definitionPanelOpenChange, open, value, item);
 *        }
 *      });
 *   }
 * }
 * ```
 */ var Select = /*#__PURE__*/ function(Control) {
    _inherits$c(Select, Control);
    function Select(options) {
        var _this;
        var _ref;
        var _this__options_fieldNames, _this__picker_$body;
        _this = Control.call(this, _extends$c({
            tagName: 'span',
            type: 'button',
            controlType: 'button'
        }, SELECT_DEFAULT_OPTIONS, options)) || this;
        _this._options = deepmerge(SELECT_DEFAULT_OPTIONS, options, {
            clone: false
        });
        _this.list = options.list || [];
        if (options.value !== undefined && options.value !== null) {
            _this._value = options.value + '';
        }
        var valueKey = (_ref = (_this__options_fieldNames = _this._options.fieldNames) == null ? void 0 : _this__options_fieldNames.value) != null ? _ref : 'value';
        _this._picker = new Picker(_this.$container, {
            getPopupContainer: function getPopupContainer() {
                if (Utils.isMobile) {
                    // FIXME: 由于IOS中样式问题（如 overflow: hidden; 或 aspect-ratio: 16 / 9; 等 ）等原因，移动端强制渲染在 body 上
                    // 移动端 旋转全屏挂载 在 rootContainer
                    if (options.rootContainer.classList.contains("" + PREFIX_CLASS + "-fullscreen")) {
                        return options.rootContainer;
                    }
                    // 移动端竖屏挂载在 body 上
                    // return  document.body || options.rootContainer
                    return options.rootContainer;
                }
                return _this.$container;
            },
            trigger: Utils.isMobile ? 'click' : 'hover',
            isMobile: Utils.isMobile,
            wrapClassName: PREFIX_CLASS + "-select-picker " + PREFIX_CLASS + "-select-" + options.classNameSuffix,
            open: _this._options.open,
            offset: [
                0,
                -10
            ],
            placement: 'top',
            // zIndex: 10000,
            onOpenChange: function onOpenChange(open) {
                var item = _this.list.find(function(item) {
                    return item[valueKey] + '' === _this.value;
                });
                _this._options.onOpenChange == null ? void 0 : _this._options.onOpenChange.call(_this._options, open, _this.value, item);
            }
        });
        if (_this.list) {
            _this.updateOptions(_this.list);
        }
        _this._onSelectChange();
        _this._activeOption();
        _this._onDBlPanelClick = _this._onDBlPanelClick.bind(_this);
        (_this__picker_$body = _this._picker.$body) == null ? void 0 : _this__picker_$body.addEventListener('dblclick', _this._onDBlPanelClick);
        return _this;
    }
    var _proto = Select.prototype;
    /**
   * 更新选项列表或控件配置
   * @param options - 选项列表；传入普通对象时按控件配置增量合并（主题运行期遍历更新时会传入）
   */ _proto.updateOptions = function updateOptions(options) {
        var _this = this;
        if (options === void 0) options = [];
        if (!Array.isArray(options)) {
            if (options && (typeof options === "undefined" ? "undefined" : _type_of$5(options)) === 'object') {
                var next = _extends$c({}, this._options, options);
                this._options = next;
                Control.prototype.updateOptions.call(this, options);
            }
            return;
        }
        var list = options;
        if ((list == null ? void 0 : list.length) > 0 && this._picker) {
            var _ref, _ref1;
            var _this__options_fieldNames, _this__options_fieldNames1, _this_locale, _this__picker;
            var labelKey = (_ref = (_this__options_fieldNames = this._options.fieldNames) == null ? void 0 : _this__options_fieldNames.label) != null ? _ref : 'label';
            var valueKey = (_ref1 = (_this__options_fieldNames1 = this._options.fieldNames) == null ? void 0 : _this__options_fieldNames1.value) != null ? _ref1 : 'value';
            (_this__picker = this._picker) == null ? void 0 : _this__picker.innerHTML('<div class="' + PREFIX_CLASS + '-select-panel">\n            <ul class="' + PREFIX_CLASS + '-select-list">\n              ' + list.map(// 列表可能来自内核下发（如 setVideoLevelList 的清晰度列表），
            // data-value 与标签文本都要转义
            function(item) {
                return '\n                    <li class="' + PREFIX_CLASS + "-select-option " + (+item[valueKey] === _this.value ? "" + PREFIX_CLASS + "-active" : '') + '" data-value="' + utilsTools.escapeHtml(item[valueKey]) + '">\n                      <span>' + utilsTools.escapeHtml(item[labelKey]) + "</span>\n                    </li>\n                  ";
            }).join('') + "\n            </ul>\n            " + (Utils.isMobile ? '<div class="' + PREFIX_CLASS + '-select-cancel">\n                  <span>' + utilsTools.escapeHtml(((_this_locale = this.locale) == null ? void 0 : _this_locale.cancel) || '取消') + "</span>\n                </div>" : '') + "\n            " + (Utils.isMobile ? '<span class="' + PREFIX_CLASS + '-select-close">' + IconComponents.close() + "</span>" : '') + "\n          <div>");
            this.list = list;
            this._activeOption();
        } else if ((list == null ? void 0 : list.length) === 0) {
            var _this__picker_innerHTML, _this__picker1;
            (_this__picker1 = this._picker) == null ? void 0 : (_this__picker_innerHTML = _this__picker1.innerHTML) == null ? void 0 : _this__picker_innerHTML.call(_this__picker1, '');
        }
    };
    _proto._render = function _render(item) {
        var _ref;
        var _this__options_fieldNames;
        // 控件销毁后 $container 已被置空
        if (!this.$container || this.list.length === 0) {
            return;
        }
        var labelKey = (_ref = (_this__options_fieldNames = this._options.fieldNames) == null ? void 0 : _this__options_fieldNames.label) != null ? _ref : 'label';
        if (this.$container.querySelector("." + PREFIX_CLASS + "-select-btn")) {
            this.$container.querySelector("." + PREFIX_CLASS + "-select-btn").innerHTML = this._options.renderLabel == null ? void 0 : this._options.renderLabel.call(this._options, item == null ? void 0 : item[labelKey], item, this.list);
        } else {
            var $span = document.createElement('span');
            $span.classList.add("" + PREFIX_CLASS + "-btn", "" + PREFIX_CLASS + "-select-btn");
            $span.innerHTML = this._options.renderLabel == null ? void 0 : this._options.renderLabel.call(this._options, item == null ? void 0 : item[labelKey], item, this.list); // `<span>${item?.[labelKey] || ''}</span>` as string;
            this.$container.appendChild($span);
            if (this._options.title) {
                $span.setAttribute('title', this._options.title);
            }
        }
    };
    _proto._activeOption = function _activeOption() {
        var _this = this;
        if (this._picker) {
            var _ref;
            var _this__options_fieldNames, _this__picker_$body, _this__picker_$body1;
            var valueKey = (_ref = (_this__options_fieldNames = this._options.fieldNames) == null ? void 0 : _this__options_fieldNames.value) != null ? _ref : 'value';
            var $active = (_this__picker_$body = this._picker.$body) == null ? void 0 : _this__picker_$body.querySelector("." + PREFIX_CLASS + "-active");
            $active == null ? void 0 : $active.classList.remove(PREFIX_CLASS + '-active');
            var $target = (_this__picker_$body1 = this._picker.$body) == null ? void 0 : _this__picker_$body1.querySelector("." + PREFIX_CLASS + '-select-option[data-value="' + this.value + '"]');
            $target == null ? void 0 : $target.classList.add(PREFIX_CLASS + '-active');
            var target = this.list.find(function(item) {
                return item[valueKey] + '' === _this.value;
            });
            this._render(target);
        }
    };
    _proto._onSelectChange = function _onSelectChange() {
        var _this = this;
        if (this._picker) {
            var _ref;
            var _this__options_fieldNames;
            var valueKey = (_ref = (_this__options_fieldNames = this._options.fieldNames) == null ? void 0 : _this__options_fieldNames.value) != null ? _ref : 'value';
            this._delegationOption = delegate(this._picker.$body, "." + PREFIX_CLASS + "-select-option", 'click', function(e) {
                var target = e.delegateTarget;
                e.stopPropagation();
                if (!target.classList.contains("" + PREFIX_CLASS + "-disabled")) {
                    var value = target.getAttribute('data-value');
                    if (_this.value !== value) {
                        _this._picker.open = false;
                        _this.value = value;
                        var item = _this.list.find(function(item) {
                            return item[valueKey] + '' === _this.value;
                        });
                        _this._options.onChange == null ? void 0 : _this._options.onChange.call(_this._options, _this.value, item);
                    }
                }
            });
            this._delegationClose = delegate(this._picker.$body, "." + PREFIX_CLASS + "-select-close", 'click', function(e) {
                e.stopPropagation();
                _this._picker.open = false;
            });
            this._delegationCancel = delegate(this._picker.$body, "." + PREFIX_CLASS + "-select-cancel", 'click', function(e) {
                e.stopPropagation();
                _this._picker.open = false;
            });
        }
    };
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        var _this__delegationOption_destroy, _this__delegationOption, _this__delegationClose_destroy, _this__delegationClose, _this__delegationCancel_destroy, _this__delegationCancel;
        (_this__delegationOption = this._delegationOption) == null ? void 0 : (_this__delegationOption_destroy = _this__delegationOption.destroy) == null ? void 0 : _this__delegationOption_destroy.call(_this__delegationOption);
        this._delegationOption = null;
        (_this__delegationClose = this._delegationClose) == null ? void 0 : (_this__delegationClose_destroy = _this__delegationClose.destroy) == null ? void 0 : _this__delegationClose_destroy.call(_this__delegationClose);
        this._delegationClose = null;
        (_this__delegationCancel = this._delegationCancel) == null ? void 0 : (_this__delegationCancel_destroy = _this__delegationCancel.destroy) == null ? void 0 : _this__delegationCancel_destroy.call(_this__delegationCancel);
        this._delegationCancel = null;
        if (this._picker) {
            var _this__picker_$body, _this__picker;
            (_this__picker_$body = this._picker.$body) == null ? void 0 : _this__picker_$body.removeEventListener('dblclick', this._onDBlPanelClick);
            (_this__picker = this._picker) == null ? void 0 : _this__picker.destroy();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this._picker = null;
        }
        Control.prototype.destroy.call(this);
    };
    _proto._onDBlPanelClick = function _onDBlPanelClick(e) {
        e.stopPropagation();
        e.preventDefault();
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        this._options.onClick == null ? void 0 : this._options.onClick.call(this._options, e);
    };
    _create_class$1(Select, [
        {
            key: "value",
            get: function get() {
                return this._value;
            },
            set: function set(value) {
                // 与构造函数保持一致，统一按字符串存储，否则传入数字时 _activeOption 的 `item.value + '' === this.value` 比较会失败
                var next = value + '';
                if (this.value !== next) {
                    this._value = next;
                    this._activeOption();
                }
            }
        },
        {
            key: "disabled",
            get: /**
   * 是否禁用
   */ function get() {
                return this._disabled;
            },
            set: function set(disabled) {
                this._disabled = disabled;
                // 控件销毁后 _picker 已被置空
                if (this._picker) this._picker.disabled = disabled;
                this._updateDisabledState(disabled);
            }
        }
    ]);
    return Select;
}(Control);

function _assert_this_initialized$2(self) {
    if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
    return self;
}
function _extends$b() {
    _extends$b = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$b.apply(this, arguments);
}
function _inherits$b(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$b(subClass, superClass);
}
function _set_prototype_of$b(o, p) {
    _set_prototype_of$b = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$b(o, p);
}
function _type_of$4(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/**
 * 数字清晰度对应的 locale key，下标即清晰度等级（0 流畅 … 6 4K），不含 auto。
 * 来源 VIDEO_LEVEL_NAME：整数键按升序枚举，过滤掉 'auto' 后下标与等级一一对应。
 */ var DEFINITION_LEVELS_LOCALE = Object.entries(VIDEO_LEVEL_NAME).filter(function(param) {
    var key = param[0];
    return key !== 'auto';
}).map(function(param) {
    var localeKey = param[1];
    return localeKey;
});
var DEFINITION_DEFAULT_OPTIONS = {
    value: 1,
    list: []
};
function __filter(list, locale) {
    if (locale === void 0) locale = {};
    return list.map(function(item) {
        var levelKey = +item.level;
        var name = item.name;
        if (!name) {
            name = locale == null ? void 0 : locale[DEFINITION_LEVELS_LOCALE[levelKey]];
        }
        if (name === 'VIDEO_LEVEL_AUTO') {
            name = locale == null ? void 0 : locale[name];
        } else if (DEFINITION_LEVELS_LOCALE.includes(name)) {
            name = locale == null ? void 0 : locale[DEFINITION_LEVELS_LOCALE[levelKey]];
        }
        return {
            name: name,
            level: item.level + '',
            streamTypeIn: item.streamTypeIn
        };
    });
}
/**
 * 清晰度切换控件
 *
 * 清晰度切换控件有三套UI
 * 1. PC 端默认UI，hover 展示清晰度切换面板
 * 2. 移动端 picker选择器清晰度切换面板  + 取消按钮
 * 3. 移动端全屏模式右侧菜单清晰度切换面板
 *
 * @category Control
 */ var Definition = /*#__PURE__*/ function(Select) {
    _inherits$b(Definition, Select);
    function Definition(options) {
        if (options === void 0) options = {};
        var _this;
        var _options_props, _options_props1, _options_locales_options_language;
        _this = Select.call(this, _extends$b({}, DEFINITION_DEFAULT_OPTIONS, {
            value: (_options_props = options.props) == null ? void 0 : _options_props.videoLevel
        }, options, {
            fieldNames: {
                label: 'name',
                value: 'level'
            },
            list: __filter((options == null ? void 0 : options.list) || ((_options_props1 = options.props) == null ? void 0 : _options_props1.videoLevelList) || [], (options == null ? void 0 : options.locales[options.language]) || {}),
            title: options == null ? void 0 : (_options_locales_options_language = options.locales[options.language]) == null ? void 0 : _options_locales_options_language.BTN_HD,
            controlType: 'button',
            classNameSuffix: 'definition',
            renderLabel: function renderLabel(label, item, list) {
                var _list_;
                // 文案来自 options.locales，name / label 来自内核下发的清晰度列表，都要转义
                if ((item == null ? void 0 : item.level) === 'auto') {
                    var _options_locales_options_language;
                    var realItem = list.find(function(it) {
                        return it.level === _assert_this_initialized$2(_this)._level;
                    });
                    return "<span>" + utilsTools.escapeHtml(options == null ? void 0 : (_options_locales_options_language = options.locales[options.language]) == null ? void 0 : _options_locales_options_language.VIDEO_LEVEL_AUTO) + "(" + utilsTools.escapeHtml((realItem == null ? void 0 : realItem.name) || '') + ")</span>";
                }
                // 如果 label 不存在，则不显示label，直接显示list的第一个label， 一般自定义清晰度列表可能会出现
                return "<span>" + utilsTools.escapeHtml(label || ((_list_ = list[0]) == null ? void 0 : _list_.name) || '') + "</span>";
            },
            onChange: function onChange(value, item) {
                var _options_onChange;
                options == null ? void 0 : (_options_onChange = options.onChange) == null ? void 0 : _options_onChange.call(options, value, item);
                if (value === 'auto') {
                    _assert_this_initialized$2(_this).emit(EVENTS.control.definitionChange, 'auto', _assert_this_initialized$2(_this)._level);
                } else {
                    _assert_this_initialized$2(_this)._level = value;
                    _assert_this_initialized$2(_this).emit(EVENTS.control.definitionChange, value, item);
                }
            },
            onOpenChange: function onOpenChange(open, value, item) {
                var _options_onOpenChange;
                options == null ? void 0 : (_options_onOpenChange = options.onOpenChange) == null ? void 0 : _options_onOpenChange.call(options, open, value, item);
                _assert_this_initialized$2(_this).emit(EVENTS.control.definitionPanelOpenChange, open, value, item);
            }
        })) || this, _this._level = '';
        _this.options = options || {};
        // 清晰度列表更新（设备清晰度 / 能力集查询完成后，主题经 _themeEventemitter 转发过来）
        _this.on(EVENTS.setVideoLevelList, function(list) {
            Select.prototype.updateOptions.call(_assert_this_initialized$2(_this), __filter(list || [], _this.locale));
        });
        _this.on(EVENTS.currentVideoLevel, function(item, realLevel) {
            var l = (typeof item === "undefined" ? "undefined" : _type_of$4(item)) === 'object' ? item.level : item;
            _this._level = realLevel + '';
            if (l === 'auto') {
                var _options_locales_options_language;
                var realItem = _this.list.find(function(it) {
                    return it.level === _this._level;
                });
                // 文案来自 options.locales，realItem.name 来自内核下发的清晰度列表，两者都要转义
                _this.$container.querySelector("." + PREFIX_CLASS + "-select-btn").innerHTML = "\n          <span>" + utilsTools.escapeHtml(options == null ? void 0 : (_options_locales_options_language = options.locales[options.language]) == null ? void 0 : _options_locales_options_language.VIDEO_LEVEL_AUTO) + "(" + utilsTools.escapeHtml((realItem == null ? void 0 : realItem.name) || '') + ")</span>\n        ";
            } else {
                if (_this.value !== _this._level + '') _this.value = _this._level + '';
            }
        });
        return _this;
    }
    var _proto = Definition.prototype;
    /**
   * 重置，恢复默认值
   * @param hide 默认不隐藏
   */ _proto.reset = function reset(hide) {
        Select.prototype.reset.call(this, hide);
    };
    return Definition;
}(Select);
/**
   * 清晰度切换只在直播下有意义：回放播的是已落盘的码流，清晰度由录制时决定。
   *
   * 依据是内置模板分布（`hd` 只出现在 pcLive / mobileLive / security），控件本身无硬约束。
   * 若后续确认本地卡回放支持主/子码流切换，把 `'rec'` 加进来即可。
   */ Definition.supportedPlayTypes = [
    'live'
];

function _assert_this_initialized$1(self) {
    if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
    return self;
}
function _extends$a() {
    _extends$a = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$a.apply(this, arguments);
}
function _inherits$a(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$a(subClass, superClass);
}
function _set_prototype_of$a(o, p) {
    _set_prototype_of$a = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$a(o, p);
}
function _type_of$3(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
// 支持的倍速列表, 需要是 2 的指数，不能小于 0.5， 最大 16 倍
var SUPPORT_SPEED = [
    0.5,
    1,
    2,
    4,
    8,
    16
]; // 8, 16
/** 本地卡回放与标准流回放最高只支持 4x，8 倍及以上要滤掉 */ var LOCAL_MAX_SPEED = 8;
var SPEED_DEFAULT_OPTIONS = {
    /**
   * 默认倍速 1, 如果传入的值不在列表中会使用 1 倍速，可能会没有选中
   * 暂时不支持初始化时设置倍速
   */ // value: 1, // 对应list 中的 value
    // 这里不要设置多语言， 比较麻烦
    /**
   * 倍速列表, 需要是 2 的指数，不能小于 0.5， 最大 16 倍
   */ list: SUPPORT_SPEED.slice().reverse().map(function(speed) {
        return {
            label: "" + speed + "x",
            value: speed
        };
    })
};
/** 云端回放（云存储、云录制）的默认倍速列表，支持到 16x */ var DEFAULT_CLOUD_SPEED_LIST = SPEED_DEFAULT_OPTIONS.list;
/** 本地卡回放与标准流回放的默认倍速列表，最高 4x */ var DEFAULT_LOCAL_SPEED_LIST = DEFAULT_CLOUD_SPEED_LIST.filter(function(item) {
    return Number(item.value) < LOCAL_MAX_SPEED;
});
/**
 * 倍速切换控件, 不支持动态切换倍速列表
 *
 * 注意：
 *   1. 本地回放倍速需要设备本身支持才可以， 如果不支持切换后的倍数不会生效， 云端回放（云存储，云录制）倍速都是支持， 需要是 2 的指数，不能小于 0.5， 最大 16 倍；
 *   2. 标准流不支持；
 * @category Control
 */ var Speed = /*#__PURE__*/ function(Select) {
    _inherits$a(Speed, Select);
    function Speed(options) {
        var _this;
        var _options_locales_options_language, _options_locales;
        _this = Select.call(this, _extends$a({}, SPEED_DEFAULT_OPTIONS, options, {
            value: (options.props.speed || 1) + '',
            classNameSuffix: 'speed',
            controlType: 'button',
            title: options == null ? void 0 : (_options_locales = options.locales) == null ? void 0 : (_options_locales_options_language = _options_locales[options.language]) == null ? void 0 : _options_locales_options_language.BTN_SPEED,
            onChange: function onChange(value, item) {
                var _options_onChange;
                value = +value;
                options == null ? void 0 : (_options_onChange = options.onChange) == null ? void 0 : _options_onChange.call(options, value, item);
                _assert_this_initialized$1(_this).emit(EVENTS.control.speedChange, value, item);
            },
            onOpenChange: function onOpenChange(open, value, item) {
                var _options_onOpenChange;
                value = +value;
                options == null ? void 0 : (_options_onOpenChange = options.onOpenChange) == null ? void 0 : _options_onOpenChange.call(options, open, value, item);
                _assert_this_initialized$1(_this).emit(EVENTS.control.speedPanelOpenChange, open, value, item);
            }
        })) || this, /** 用户按回放类型传入的倍速列表，切换回放类型时据此重新解析 */ _this._userSpeedLists = {};
        _this._userSpeedLists = {
            list: options.list,
            rec: options.rec,
            cloudRec: options.cloudRec,
            cloudRecord: options.cloudRecord
        };
        _this._speedUrl = options.props.url;
        _this._speedPlayType = options.props.playType;
        _this._updateSpeedList(_this._speedPlayType, _this._speedUrl);
        _this.on(EVENTS.speedChange, function(speed) {
            if (_this.value !== speed + '') _this.value = speed + '';
        });
        _this.on(EVENTS.control.recTypeChange, function(type) {
            // 切换回放类型后当前倍速可能不在新列表里，需要回落到列表内的档位
            _this._speedPlayType = type;
            _this._updateSpeedList(type, _this._speedUrl, true);
        });
        return _this;
    }
    var _proto = Speed.prototype;
    /**
   * 更新控件配置：播放地址 / 回放类型变化后重算倍速列表
   */ _proto.updateOptions = function updateOptions(options) {
        if (options === void 0) options = [];
        var _options_url, _options_playType;
        if (Array.isArray(options)) {
            Select.prototype.updateOptions.call(this, options);
            return;
        }
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$3(options)) !== 'object') return;
        Select.prototype.updateOptions.call(this, options);
        var props = options.props || {};
        var nextUrl = (_options_url = options.url) != null ? _options_url : props.url;
        var nextPlayType = (_options_playType = options.playType) != null ? _options_playType : props.playType;
        var urlChanged = nextUrl !== undefined && nextUrl !== this._speedUrl;
        var playTypeChanged = nextPlayType !== undefined && nextPlayType !== this._speedPlayType;
        if (nextUrl !== undefined) this._speedUrl = nextUrl;
        if (nextPlayType !== undefined) this._speedPlayType = nextPlayType;
        if (urlChanged || playTypeChanged) {
            this._updateSpeedList(this._speedPlayType, this._speedUrl, true);
        }
    };
    /**
   * 按回放类型重算倍速列表
   * @param type 回放类型
   * @param url 播放地址，标准流回放（/openpb/）按本地回放的上限处理
   * @param syncValue 是否把当前倍速同步到新列表内
   */ _proto._updateSpeedList = function _updateSpeedList(type, url, syncValue) {
        if (syncValue === void 0) syncValue = false;
        this.updateOptions(this._resolveSpeedList(type, url));
        if (syncValue) this._syncValueWithList();
    };
    /**
   * 解析某类回放该用哪份倍速列表
   *
   * 优先级：按回放类型单独配置的列表 > 通用 `list` > 内置默认列表。
   * 用户显式配置时不做过滤，交给调用方自己决定档位。
   */ _proto._resolveSpeedList = function _resolveSpeedList(type, url) {
        var _this__userSpeedLists_type;
        var userList = (_this__userSpeedLists_type = this._userSpeedLists[type]) != null ? _this__userSpeedLists_type : this._userSpeedLists.list;
        if (userList == null ? void 0 : userList.length) {
            return userList;
        }
        // 非用户自定义  /openpb/ 是标准流回放路径
        if (url == null ? void 0 : url.includes('/openpb/')) {
            // ezopen本地回放 或 hls 回放 不支持 8 16 32 倍速
            return DEFAULT_LOCAL_SPEED_LIST;
        }
        if (type === 'cloudRec' || type === 'cloudRecord') {
            // 云端回放 支持 8 16 32 倍速
            return DEFAULT_CLOUD_SPEED_LIST;
        }
        // 本地卡回放与三方默认回放按保守策略过滤
        return DEFAULT_LOCAL_SPEED_LIST;
    };
    /**
   * 当前倍速不在新列表里时，回落到不超过它的最高档位（没有则取最小档位）。
   *
   * 例如云存储回放停在 8x 时切到本地卡回放，8x 不在列表里，
   * 不处理的话按钮上会渲染成空 label，且控件显示与播放器实际倍速对不上。
   */ _proto._syncValueWithList = function _syncValueWithList() {
        var _this = this;
        var _this_value, _speeds_filter_pop;
        var list = this.list || [];
        if (list.some(function(item) {
            return item.value + '' === _this.value;
        })) {
            return;
        }
        var speeds = list.map(function(item) {
            return Number(item.value);
        }).filter(function(speed) {
            return !Number.isNaN(speed);
        }).sort(function(a, b) {
            return a - b;
        });
        var current = +((_this_value = this.value) != null ? _this_value : 0);
        // 优先退到不超过当前值的最高档位，否则取最小档位
        var target = (_speeds_filter_pop = speeds.filter(function(speed) {
            return speed <= current;
        }).pop()) != null ? _speeds_filter_pop : speeds[0];
        if (target === undefined) {
            return;
        }
        this.value = target + '';
        this.emit(EVENTS.control.speedChange, target, list.find(function(item) {
            return item.value + '' === _this.value;
        }));
    };
    _proto.reset = function reset(hide) {
        this.value = 1 + '';
        Select.prototype.reset.call(this, hide);
    };
    return Speed;
}(Select);
/**
   * 倍速只对回放有意义；直播是实时流，没有倍速语义。
   *
   * 三类回放都支持，但档位上限不同（见 `_resolveSpeedList`）：
   * 本地卡回放与标准流 ≤ 4x，云存储 / 云录制 ≤ 16x。
   */ Speed.supportedPlayTypes = [
    'rec',
    'cloudRec',
    'cloudRecord'
];

function _assert_this_initialized(self) {
    if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
    return self;
}
function _extends$9() {
    _extends$9 = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$9.apply(this, arguments);
}
function _inherits$9(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$9(subClass, superClass);
}
function _set_prototype_of$9(o, p) {
    _set_prototype_of$9 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$9(o, p);
}
function _type_of$2(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/** 默认的码流顺序 */ var DEFAULT_STREAM_TYPES = [
    {
        streamTypeIn: 1
    },
    {
        streamTypeIn: 2
    }
];
/** 码流对应的 locale key */ var STREAM_TYPE_LOCALE = {
    1: 'STREAM_TYPE_MAIN',
    2: 'STREAM_TYPE_SUB'
};
/** 码流对应的兜底文案（locale 缺失时使用） */ var STREAM_TYPE_FALLBACK = {
    1: '主码流',
    2: '子码流'
};
function isStreamTypeIn(value) {
    return value === 1 || value === 2;
}
/** 把用户传入的码流列表转成 Select 的列表项 */ function toSelectList(list, locale) {
    if (locale === void 0) locale = {};
    return ((list == null ? void 0 : list.length) ? list : DEFAULT_STREAM_TYPES).filter(function(item) {
        return isStreamTypeIn(+(item == null ? void 0 : item.streamTypeIn));
    }).map(function(item) {
        var streamTypeIn = +item.streamTypeIn;
        return {
            label: item.name || locale[STREAM_TYPE_LOCALE[streamTypeIn]] || STREAM_TYPE_FALLBACK[streamTypeIn],
            value: streamTypeIn
        };
    });
}
/**
 * 码流切换控件（主码流 / 子码流）
 *
 * 用于本地回放：设备同时支持主、子码流时，让用户选择回放哪一路码流。
 * 切换后派发 `Control.streamTypeChange`，参数为 1（主码流）或 2（子码流），由 SDK 层负责实际切换。
 *
 * @category Control
 */ var StreamType = /*#__PURE__*/ function(Select) {
    _inherits$9(StreamType, Select);
    function StreamType(options) {
        if (options === void 0) options = {};
        var _this;
        var _ref, _ref1;
        var _options_locales, _options_props_urlInfo, _options_props, _list_, _options_props1, _options_props2;
        var locale = (options == null ? void 0 : (_options_locales = options.locales) == null ? void 0 : _options_locales[options.language]) || {};
        // list 在 StreamTypeOptions 中被 Omit 掉后会退化为 any，这里显式收窄为码流列表
        var list = toSelectList(options.list, locale);
        var urlStreamTypeIn = +((_ref = (_options_props = options.props) == null ? void 0 : (_options_props_urlInfo = _options_props.urlInfo) == null ? void 0 : _options_props_urlInfo.streamTypeIn) != null ? _ref : 0);
        var initial = [
            options.value,
            urlStreamTypeIn
        ].find(function(v) {
            return isStreamTypeIn(v) && list.some(function(item) {
                return item.value === v;
            });
        });
        _this = Select.call(this, _extends$9({}, options, {
            // 列表里没有的码流不能作为初始值，否则按钮上会渲染成空 label
            value: String((_ref1 = initial != null ? initial : (_list_ = list[0]) == null ? void 0 : _list_.value) != null ? _ref1 : 1),
            list: list,
            fieldNames: {
                label: 'label',
                value: 'value'
            },
            title: locale.BTN_STREAM_TYPE,
            controlType: 'button',
            classNameSuffix: 'stream-type',
            onChange: function onChange(value, item) {
                var _options_onChange;
                var streamTypeIn = +value;
                options == null ? void 0 : (_options_onChange = options.onChange) == null ? void 0 : _options_onChange.call(options, streamTypeIn, item);
                _assert_this_initialized(_this).emit(EVENTS.control.streamTypeChange, streamTypeIn, item);
            },
            onOpenChange: function onOpenChange(open, value, item) {
                var _options_onOpenChange;
                var streamTypeIn = +value;
                options == null ? void 0 : (_options_onOpenChange = options.onOpenChange) == null ? void 0 : _options_onOpenChange.call(options, open, streamTypeIn, item);
                _assert_this_initialized(_this).emit(EVENTS.control.streamTypePanelOpenChange, open, streamTypeIn, item);
            }
        })) || this, /** 设备是否支持主子码流，默认 false */ _this._supported = false, /** 当前回放类型 */ _this._recType = '';
        // SDK / 外部同步当前码流（例如切换地址后），只改显示，不再派发 Control.streamTypeChange
        _this.on(EVENTS.streamTypeChange, function(streamTypeIn) {
            if (_this.list.some(function(item) {
                return item.value + '' === streamTypeIn + '';
            }) && _this.value !== streamTypeIn + '') {
                _this.value = streamTypeIn + '';
            }
        });
        // 手动切换回放类型（Rec 控件）后同步显隐
        _this.on(EVENTS.control.recTypeChange, function(type) {
            return _this.syncByRecType(type);
        });
        // 初始状态：默认不支持（隐藏），props.supportLocalRecordStreamType 为 true（事件早于控件渲染）时才展示
        _this._supported = ((_options_props1 = options.props) == null ? void 0 : _options_props1.supportLocalRecordStreamType) === true;
        _this.syncByRecType((_options_props2 = options.props) == null ? void 0 : _options_props2.playType);
        return _this;
    }
    var _proto = StreamType.prototype;
    /**
   * 设置是否支持主子码流切换。默认不支持（控件隐藏），收到 `supportLocalRecordStreamType` 事件后调用。
   * @param support 默认 true
   * @param streamTypeIn 可选，同时同步当前码流（1 主码流 / 2 子码流），列表里没有的值会被忽略
   */ _proto.setSupported = function setSupported(support, streamTypeIn) {
        if (support === void 0) support = true;
        this._supported = support;
        if ((streamTypeIn === 1 || streamTypeIn === 2) && this.list.some(function(item) {
            return item.value + '' === streamTypeIn + '';
        }) && this.value !== streamTypeIn + '') {
            this.value = streamTypeIn + '';
        }
        this._updateVisible();
    };
    /**
   * 更新控件配置：播放地址变化后同步显隐与当前码流
   */ _proto.updateOptions = function updateOptions(options) {
        if (options === void 0) options = [];
        var _options_urlInfo, _ref, _options_playType;
        if (Array.isArray(options)) {
            Select.prototype.updateOptions.call(this, options);
            return;
        }
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$2(options)) !== 'object') return;
        Select.prototype.updateOptions.call(this, options);
        var props = options.props || {};
        var urlInfo = (_options_urlInfo = options.urlInfo) != null ? _options_urlInfo : props.urlInfo;
        var streamTypeIn = +((_ref = urlInfo == null ? void 0 : urlInfo.streamTypeIn) != null ? _ref : 0);
        var validStreamTypeIn = isStreamTypeIn(streamTypeIn) ? streamTypeIn : undefined;
        if (typeof props.supportLocalRecordStreamType === 'boolean') {
            this.setSupported(props.supportLocalRecordStreamType, validStreamTypeIn);
        } else if (validStreamTypeIn !== undefined && this.list.some(function(item) {
            return item.value + '' === validStreamTypeIn + '';
        }) && this.value !== validStreamTypeIn + '') {
            this.value = validStreamTypeIn + '';
        }
        var playType = (_options_playType = options.playType) != null ? _options_playType : props.playType;
        if (playType !== undefined) {
            this.syncByRecType(playType);
        }
    };
    /**
   * 按回放类型更新显隐：只有本地回放（`rec`）才有主、子码流，直播、云存储、云录制下隐藏。
   *
   * 在初始化、手动切换回放类型、播放地址切换（首帧）后调用。
   * @param recType 回放类型，直播 / 未知时为空
   */ _proto.syncByRecType = function syncByRecType(recType) {
        this._recType = recType || '';
        this._updateVisible();
    };
    /** 显示条件：设备支持主子码流 且 当前是本地回放 */ _proto._updateVisible = function _updateVisible() {
        // 控件销毁后 $container 已被置空
        if (!this.$container) return;
        var visible = this._supported && this._recType === 'rec';
        this.$container.style.display = visible ? '' : 'none';
        this.$container.classList.toggle("" + PREFIX_CLASS + "-hide", !visible);
    };
    /**
   * 重置，恢复默认码流（列表第一项，通常是主码流）
   * @param hide 默认不隐藏
   */ _proto.reset = function reset(hide) {
        var _this_list_, _this_list;
        var first = (_this_list = this.list) == null ? void 0 : (_this_list_ = _this_list[0]) == null ? void 0 : _this_list_.value;
        if (first !== undefined) this.value = first + '';
        Select.prototype.reset.call(this, hide);
    };
    return StreamType;
}(Select);
/**
   * 码流切换只对本地回放有意义（设备存储的录像分主、子码流两路），
   * 直播的主子码流由清晰度控件（`definition`）承担；云存储 / 云录制没有这个概念。
   *
   * 这里仍声明三类回放都「支持」：内置回放模板（pcRec / mobileRec）是三类回放共用的，
   * 控件自己会在非本地回放时隐藏（见 {@link syncByRecType}），不需要再对云回放告警；
   * 直播地址配回放模板时依然会提示。
   */ StreamType.supportedPlayTypes = [
    'rec',
    'cloudRec',
    'cloudRecord'
];

function _extends$8() {
    _extends$8 = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$8.apply(this, arguments);
}
function _inherits$8(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$8(subClass, superClass);
}
function _set_prototype_of$8(o, p) {
    _set_prototype_of$8 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$8(o, p);
}
/**
 * 日历选择器控件
 * @category Control
 */ var DatePickerControl = /*#__PURE__*/ function(Control) {
    _inherits$8(DatePickerControl, Control);
    function DatePickerControl(options) {
        var _this;
        var _this_options_props_urlInfo_searchParams, _this_options_props_urlInfo, _this_options_props;
        _this = Control.call(this, _extends$8({
            maxDate: new Date()
        }, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'date'
        })) || this;
        _this.options = options;
        _this._value = utilsTools.DateTime.format(((_this_options_props = _this.options.props) == null ? void 0 : (_this_options_props_urlInfo = _this_options_props.urlInfo) == null ? void 0 : (_this_options_props_urlInfo_searchParams = _this_options_props_urlInfo.searchParams) == null ? void 0 : _this_options_props_urlInfo_searchParams.begin) || new Date(), 'YYYY-MM-DD');
        // 面板首次展示的就是选中日期所在月份，初始化后不应触发年 / 月变化
        _this._renderMonth = _this._value.slice(0, 7);
        _this._render();
        // 日期上的点
        _this.on(EVENTS.control.dateMonthChange, function(dates) {
            var _this_datePicker_updateBadges, _this_datePicker;
            (_this_datePicker = _this.datePicker) == null ? void 0 : (_this_datePicker_updateBadges = _this_datePicker.updateBadges) == null ? void 0 : _this_datePicker_updateBadges.call(_this_datePicker, dates);
        });
        return _this;
    }
    var _proto = DatePickerControl.prototype;
    _proto._render = function _render() {
        var _this = this;
        var _this_options_props;
        var isMobile1 = utilsTools.isMobile();
        if (isMobile1) {
            var _this_locale;
            // title 来自 options.locales，必须转义后再拼进属性
            this.$container.innerHTML = '\n        <span class="' + PREFIX_CLASS + '-mobile-date-filter" title="' + utilsTools.escapeHtml(((_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_CALENDAR) || '') + '">\n          <span class="' + PREFIX_CLASS + '-mobile-date-filter-value">' + utilsTools.escapeHtml(this._getDateStr()) + "</span>\n          " + IconComponents.filter() + "\n        <span>";
        } else {
            var _this_locale1;
            this.$container.innerHTML = IconComponents.date({
                title: (_this_locale1 = this.locale) == null ? void 0 : _this_locale1.BTN_CALENDAR
            });
        }
        this.datePicker = new controlDatePicker.DatePicker(this.$container, _extends$8({
            isMobile: isMobile1,
            mode: 'date',
            offset: [
                0,
                -10
            ],
            badges: ((_this_options_props = this.options.props) == null ? void 0 : _this_options_props.recMonth) || [],
            language: this.options.language === 'zh' ? 'zh' : 'en',
            current: utilsTools.DateTime.toDate(this._value),
            placement: 'tr',
            triggerClose: true,
            disabledDate: function disabledDate(date) {
                return date.getTime() > (_this.options.maxDate || new Date()).getTime();
            }
        }, this.options || {}, {
            // 不支持自定义
            getPopupContainer: function getPopupContainer() {
                return _this.$container;
            },
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            onOk: function onOk(date, _mode) {
                if (date && _this._value !== utilsTools.DateTime.format(date, 'YYYY-MM-DD') && isMobile1) {
                    _this._value = utilsTools.DateTime.format(date, 'YYYY-MM-DD');
                    _this.options.onOk == null ? void 0 : _this.options.onOk.call(_this.options, date);
                    _this.emit(EVENTS.control.dateChange, date);
                    if (date && _this.$container.querySelector("." + PREFIX_CLASS + "-mobile-date-filter-value")) {
                        // 纯文本，用 textContent 避免把日期字符串交给 HTML 解析器
                        _this.$container.querySelector("." + PREFIX_CLASS + "-mobile-date-filter-value").textContent = _this._getDateStr();
                    }
                }
            },
            onChange: function onChange(date, mode) {
                if (date && _this._value !== utilsTools.DateTime.format(date, 'YYYY-MM-DD') && !isMobile1 && mode === 'date') {
                    _this._value = utilsTools.DateTime.format(date, 'YYYY-MM-DD');
                    _this.options.onChange == null ? void 0 : _this.options.onChange.call(_this.options, date);
                    _this.emit(EVENTS.control.dateChange, date);
                }
            },
            // 日历面板「上一月 / 上一年」，底层两种翻页都回调 onPrevMonth
            onPrevMonth: function onPrevMonth(current, prev) {
                _this.options.onPrevMonth == null ? void 0 : _this.options.onPrevMonth.call(_this.options, current, prev);
                _this._onPanelDateChange(prev);
            },
            // 日历面板「下一月 / 下一年」，底层两种翻页都回调 onNextMonth
            onNextMonth: function onNextMonth(current, next) {
                _this.options.onNextMonth == null ? void 0 : _this.options.onNextMonth.call(_this.options, current, next);
                _this._onPanelDateChange(next);
            },
            // 月 / 年面板中点选单元格同样会改变日历展示的年月，但底层不回调翻页钩子
            onCell: function onCell(date, mode) {
                _this.options.onCell == null ? void 0 : _this.options.onCell.call(_this.options, date, mode);
                if (mode !== 'date' && !_this._isPanelCellDisabled(date, mode)) _this._onPanelDateChange(date);
            },
            onOpenChange: function onOpenChange(open) {
                _this.options.onPanelChange == null ? void 0 : _this.options.onPanelChange.call(_this.options, open, _this.datePicker.current);
                _this.emit(EVENTS.control.datePanelOpenChange, open, _this.datePicker.current);
                // 面板重新打开会跳回选中日期所在月份，且底层不会回调翻页钩子，这里补齐
                if (open) _this._onPanelDateChange(_this.datePicker.current);
            }
        }));
    };
    /**
   * 设置日期, change = true 时触发 onChange 事件
   * @param date 设置的日期
   * @param change 是否触发 onChange 事件
   */ _proto.setDate = function setDate(date, change) {
        if (change === void 0) change = true;
        var _this_datePicker;
        // 控件销毁后 datePicker 与 $container 均已清空，直接忽略
        if (!this.$container) return;
        (_this_datePicker = this.datePicker) == null ? void 0 : _this_datePicker.setCurrent(date, change);
        // 主动设值由调用方发起，同步展示月份但不触发年 / 月变化回调
        if (date) this._renderMonth = utilsTools.DateTime.format(date, 'YYYY-MM');
        if (date && !change && this._value !== utilsTools.DateTime.format(date, 'YYYY-MM-DD')) {
            this._value = utilsTools.DateTime.format(date, 'YYYY-MM-DD');
            if (date && this.$container.querySelector("." + PREFIX_CLASS + "-mobile-date-filter-value")) {
                this.$container.querySelector("." + PREFIX_CLASS + "-mobile-date-filter-value").textContent = this._getDateStr();
            }
        }
    };
    _proto.reset = function reset() {
        if (this.datePicker) this.datePicker.open = false;
        Control.prototype.reset.call(this);
    };
    /**
   * 销毁控件
   * @override
   */ _proto.destroy = function destroy() {
        if (this.datePicker) {
            this.datePicker.destroy();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this.datePicker = null;
        }
        Control.prototype.destroy.call(this);
    };
    _proto._getDateStr = function _getDateStr() {
        var arr = this._value.split('-');
        return arr[1] + "." + arr[2];
    };
    /**
   * 月 / 年面板中被点选的单元格是否已被调用方禁用
   *
   * 禁用的单元格底层不会切换展示的年月，因此不应派发变化
   * @param date 单元格日期
   * @param mode 当前面板模式
   */ _proto._isPanelCellDisabled = function _isPanelCellDisabled(date, mode) {
        if (mode === 'month') return !!(this.options.disabledMonth == null ? void 0 : this.options.disabledMonth.call(this.options, date, utilsTools.DateTime.format(date, 'YYYY-MM')));
        if (mode === 'year') return !!(this.options.disabledYear == null ? void 0 : this.options.disabledYear.call(this.options, date, date.getFullYear()));
        return false;
    };
    /**
   * 日历面板展示的年月发生变化时，派发年份 / 月份变化
   *
   * 年份变化会先于月份变化派发；跨年翻页（如 2026-01 -> 2025-12）两者都会触发
   * @param renderDate 面板当前展示的日期
   */ _proto._onPanelDateChange = function _onPanelDateChange(renderDate) {
        if (!renderDate) return;
        var month = utilsTools.DateTime.format(renderDate, 'YYYY-MM');
        if (!month || month === this._renderMonth) return;
        var prevYear = this._renderMonth.slice(0, 4);
        var year = month.slice(0, 4);
        this._renderMonth = month;
        if (year !== prevYear) {
            this.options.onYearChange == null ? void 0 : this.options.onYearChange.call(this.options, renderDate, year);
            this.emit(EVENTS.control.datePanelYearChange, renderDate, year);
        }
        this.options.onMonthChange == null ? void 0 : this.options.onMonthChange.call(this.options, renderDate, month);
        this.emit(EVENTS.control.datePanelMonthChange, renderDate, month);
    };
    /**
   * 点击 Control 会触发
   * @overload super._onControlClick(e: Event)
   */ _proto._onControlClick = function _onControlClick(e) {
        Control.prototype._onControlClick.call(this, e);
    };
    return DatePickerControl;
}(Control);
/** 选日期是为了定位录像，只对回放有意义（初值取自 `urlInfo.searchParams.begin`） */ DatePickerControl.supportedPlayTypes = [
    'rec',
    'cloudRec',
    'cloudRecord'
];

function _extends$7() {
    _extends$7 = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$7.apply(this, arguments);
}
function _inherits$7(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$7(subClass, superClass);
}
function _set_prototype_of$7(o, p) {
    _set_prototype_of$7 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$7(o, p);
}
/** 时间格式 HH:mm:ss */ var TIME_FORMAT = 'HH:mm:ss';
/**
 * 时间选择器控件
 * @category Control
 */ var TimePickerControl = /*#__PURE__*/ function(Control) {
    _inherits$7(TimePickerControl, Control);
    function TimePickerControl(options) {
        var _this;
        var _this_options_props_urlInfo_searchParams, _this_options_props_urlInfo, _this_options_props;
        _this = Control.call(this, _extends$7({}, options, {
            tagName: 'span',
            controlType: 'button',
            classNameSuffix: 'time'
        })) || this;
        _this.options = options;
        _this._value = utilsTools.DateTime.format(((_this_options_props = _this.options.props) == null ? void 0 : (_this_options_props_urlInfo = _this_options_props.urlInfo) == null ? void 0 : (_this_options_props_urlInfo_searchParams = _this_options_props_urlInfo.searchParams) == null ? void 0 : _this_options_props_urlInfo_searchParams.begin) || _this.options.current || new Date(), TIME_FORMAT);
        _this._render();
        return _this;
    }
    var _proto = TimePickerControl.prototype;
    _proto._render = function _render() {
        var _this = this;
        var _this_locale;
        utilsTools.isMobile();
        // if (isMobile1) {
        //   this.$container.innerHTML = `
        //     <span class="${PREFIX_CLASS}-mobile-date-filter" title="${(this.locale?.BTN_TIME || '') as string}">
        //       <span class="${PREFIX_CLASS}-mobile-date-filter-value">${this._getTimeStr()}</span>
        //       ${IconComponents.filter()}
        //     <span>`;
        // } else {
        this.$container.innerHTML = IconComponents.time({
            title: (_this_locale = this.locale) == null ? void 0 : _this_locale.BTN_TIME
        });
        // }
        this.timePicker = new controlDatePicker.TimePicker(this.$container, _extends$7({
            showHeader: false,
            isMobile: false,
            offset: [
                0,
                -10
            ],
            language: this.options.language === 'zh' ? 'zh' : 'en',
            current: this._value,
            placement: 'tr',
            triggerClose: true
        }, this.options || {}, {
            // 不支持自定义
            getPopupContainer: function getPopupContainer() {
                return _this.$container;
            },
            onChange: function onChange(time, _times) {
                if (time && _this._value !== time) {
                    _this._value = time;
                    _this.options.onChange == null ? void 0 : _this.options.onChange.call(_this.options, time, _times);
                    _this.emit(EVENTS.control.timeChange, time);
                }
            },
            onOpenChange: function onOpenChange(open) {
                _this.options.onPanelChange == null ? void 0 : _this.options.onPanelChange.call(_this.options, open, _this.timePicker.current);
                _this.emit(EVENTS.control.timePanelOpenChange, open, _this.timePicker.current);
            }
        }));
    };
    /**
   * 设置时间
   * @param time 设置的时间 HH:mm:ss
   */ _proto.setTime = function setTime(time) {
        var _this_timePicker;
        // 控件销毁后 timePicker 与 $container 均已清空，直接忽略
        if (!this.$container) return;
        (_this_timePicker = this.timePicker) == null ? void 0 : _this_timePicker.setCurrent(time);
        if (time && this._value !== time) {
            this._value = time;
            var valueEl = this.$container.querySelector("." + PREFIX_CLASS + "-mobile-date-filter-value");
            if (valueEl) {
                // time 由调用方传入（setTime 是公开方法），只需纯文本，走 textContent
                valueEl.textContent = this._getTimeStr();
            }
        }
    };
    _proto.reset = function reset() {
        if (this.timePicker) this.timePicker.open = false;
        Control.prototype.reset.call(this);
    };
    /**
   * 销毁控件
   * @override
   */ _proto.destroy = function destroy() {
        if (this.timePicker) {
            this.timePicker.destroy();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this.timePicker = null;
        }
        Control.prototype.destroy.call(this);
    };
    _proto._getTimeStr = function _getTimeStr() {
        return this._value;
    };
    /**
   * 点击 Control 会触发
   * @overload super._onControlClick(e: Event)
   */ _proto._onControlClick = function _onControlClick(e) {
        Control.prototype._onControlClick.call(this, e);
    };
    return TimePickerControl;
}(Control);
/** 选时间是为了定位录像，只对回放有意义（初值取自 `urlInfo.searchParams.begin`） */ TimePickerControl.supportedPlayTypes = [
    'rec',
    'cloudRec',
    'cloudRecord'
];

function _extends$6() {
    _extends$6 = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$6.apply(this, arguments);
}
function _inherits$6(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$6(subClass, superClass);
}
function _set_prototype_of$6(o, p) {
    _set_prototype_of$6 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$6(o, p);
}
/**
 * 回放时间轴控件
 */ var TimeLineControl = /*#__PURE__*/ function(Control) {
    _inherits$6(TimeLineControl, Control);
    function TimeLineControl(options) {
        var _this;
        var _this__options_props, _this__options;
        _this = Control.call(this, _extends$6({}, options, {
            tagName: 'div',
            controlType: 'block',
            classNameSuffix: 'time-line'
        })) || this, _this._$add = null, _this._$reduce = null, _this._$scaleWrapper = null, _this._currentTime = 0, _this.records = [];
        _this._currentTime = 0;
        _this._options = deepmerge.all([
            {
                showTimeWidthBtn: true
            },
            options
        ], {
            clone: false
        });
        _this.records = ((_this__options = _this._options) == null ? void 0 : (_this__options_props = _this__options.props) == null ? void 0 : _this__options_props.recordList) || [];
        _this._render();
        _this.on(EVENTS.setAllDayRecTimes, function(records) {
            var // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            _this_timeLineUtil_updateTimeSections, _this_timeLineUtil;
            _this.records = records;
            (_this_timeLineUtil = _this.timeLineUtil) == null ? void 0 : (_this_timeLineUtil_updateTimeSections = _this_timeLineUtil.updateTimeSections) == null ? void 0 : _this_timeLineUtil_updateTimeSections.call(_this_timeLineUtil, records);
        });
        _this.on(EVENTS.getOSDTime, function(time) {
            if (time) {
                var // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
                _this_timeLineUtil_update, _this_timeLineUtil;
                var date = new Date(time * 1000);
                _this._currentTime = date.getTime();
                (_this_timeLineUtil = _this.timeLineUtil) == null ? void 0 : (_this_timeLineUtil_update = _this_timeLineUtil.update) == null ? void 0 : _this_timeLineUtil_update.call(_this_timeLineUtil, date);
            }
        });
        return _this;
    }
    var _proto = TimeLineControl.prototype;
    _proto._render = function _render() {
        var _this = this;
        var _this__options_showTimeWidthBtn, _this__options_showCoverFold;
        var _this_timeLineUtil_updateTimeSections, _this_timeLineUtil;
        var _timeLineOptions = _extends$6({
            language: this._options.language || 'zh',
            coverQuery: this._options.coverQuery || '',
            showTimeWidthBtn: (_this__options_showTimeWidthBtn = this._options.showTimeWidthBtn) != null ? _this__options_showTimeWidthBtn : true,
            showCoverFold: (_this__options_showCoverFold = this._options.showCoverFold) != null ? _this__options_showCoverFold : true,
            hoverTipPlacement: 'top'
        }, this._options || {}, {
            showSectionIcon: false,
            onClickSeek: function onClickSeek(date) {
                if (date == null ? void 0 : date.getTime()) {
                    _this._options.onClickSeek == null ? void 0 : _this._options.onClickSeek.call(_this._options, date);
                    _this.emit(EVENTS.control.timeLineChange, date);
                }
            },
            onChange: function onChange(date) {
                if (_this._currentTime !== (date == null ? void 0 : date.getTime())) {
                    _this._options.onChange == null ? void 0 : _this._options.onChange.call(_this._options, date);
                    _this.emit(EVENTS.control.timeLineChange, date);
                }
            },
            onDragEnd: function onDragEnd(date, isOver) {
                var _this__options_props_playbackRange, _this__options_props, _this__options;
                _this._options.onDragEnd == null ? void 0 : _this._options.onDragEnd.call(_this._options, date, isOver);
                // 松手时鼠标已移出时间轴容器（isOver 为 false）：控件把这种拖动视为取消，
                // onChange 不会触发（见 @ezuikit/control-time-line 的 pc/index.ts _moveEndOrTouchEndFun，
                // onChange 受 _isOver 约束），于是 SDK 层的播放区间夹取拿不到事件，光标停在
                // 区间外不再被纠正 —— 播放已结束时 OSD 轮询也已停止，靠后续同步也拉不回来。
                // 这里补发一次 timeLineChange 交给 SDK 层夹取回弹。
                //
                // 必须用 isOver === false 而不是 !isOver：移动端（mobile/index.ts）调 onDragEnd
                // 时不传第二个参数，值为 undefined，用 !isOver 会让移动端每次拖动都补发，
                // 而它的 _setState 已经触发过一次 onChange，会造成重复 seek。
                // 移动端也不需要这个补丁：DragScroll 是容器内滚动，没有"拖出容器外松手"的情况。
                //
                // 无播放区间时不补发，保持控件"拖出容器不 seek"的既有语义，避免破坏存量集成
                if (isOver === false && ((_this__options = _this._options) == null ? void 0 : (_this__options_props = _this__options.props) == null ? void 0 : (_this__options_props_playbackRange = _this__options_props.playbackRange) == null ? void 0 : _this__options_props_playbackRange.begin)) {
                    _this.emit(EVENTS.control.timeLineChange, date);
                }
            },
            onPickerOpenChange: function onPickerOpenChange(open) {
                _this.emit(EVENTS.control.timeLinePanelOpenChange, open);
            },
            // 2025-10-27 仅移动端支持
            onPickerSelect: function onPickerSelect(item) {
                var date = null;
                try {
                    if ((item.startTime + '').length === 10) date = new Date(item.startTime * 1000);
                    else if ((item.startTime + '').length === 13) date = new Date(item.startTime);
                    else date = new Date(item.startTime);
                    _this._options.onChange == null ? void 0 : _this._options.onChange.call(_this._options, date);
                    _this.emit(EVENTS.control.timeLineChange, date);
                } catch (error) {
                }
            },
            onSectionIconClick: function onSectionIconClick(result) {
                _this.emit('TimeLine.onSectionIconClick', result);
            }
        });
        if (utilsTools.isMobile()) {
            this.timeLineUtil = new controlTimeLine.MobileTimeLine(this.$container, _timeLineOptions);
        } else {
            this.timeLineUtil = new controlTimeLine.TimeLine(this.$container, _timeLineOptions);
            if (this._options.showTimeWidthBtn) this._renderAddReduce();
        }
        (_this_timeLineUtil = this.timeLineUtil) == null ? void 0 : (_this_timeLineUtil_updateTimeSections = _this_timeLineUtil.updateTimeSections) == null ? void 0 : _this_timeLineUtil_updateTimeSections.call(_this_timeLineUtil, this.records);
        this.timeLineUtil.update(new Date());
    };
    _proto.setWidth = function setWidth(width) {
        // 控件销毁后 timeLineUtil 已被置空
        if (!utilsTools.isMobile() && this.timeLineUtil) this.timeLineUtil.resize(width);
    };
    _proto._renderAddReduce = function _renderAddReduce() {
        var _this = this;
        this._$add = document.createElement('span');
        this._$add.classList.add("" + PREFIX_CLASS + "-time-line-zoom-add");
        this._$add.innerHTML = IconComponents.add();
        this._$add.addEventListener('click', function() {
            if (_this.timeLineUtil) {
                var currentScale = Math.floor(_this.timeLineUtil.timeWidth);
                _this.timeLineUtil.setTimeWidth(currentScale + 1);
            }
        });
        this._$reduce = document.createElement('span');
        this._$reduce.classList.add("" + PREFIX_CLASS + "-time-line-zoom-sub");
        this._$reduce.innerHTML = IconComponents.reduce();
        this._$reduce.addEventListener('click', function() {
            if (_this.timeLineUtil) {
                var currentScale = Math.floor(_this.timeLineUtil.timeWidth);
                _this.timeLineUtil.setTimeWidth(currentScale - 1);
            }
        });
        this._$scaleWrapper = document.createElement('span');
        this._$scaleWrapper.classList.add("" + PREFIX_CLASS + "-time-line-zoom");
        this._$scaleWrapper.appendChild(this._$add);
        this._$scaleWrapper.appendChild(this._$reduce);
        this.$container.appendChild(this._$scaleWrapper);
    };
    _proto.destroy = function destroy() {
        if (this._$add) {
            this._$add.remove();
            this._$add = null;
        }
        if (this._$reduce) {
            this._$reduce.remove();
            this._$reduce = null;
        }
        if (this._$scaleWrapper) {
            this._$scaleWrapper.remove();
            this._$scaleWrapper = null;
        }
        if (this.timeLineUtil) {
            this.timeLineUtil.destroy();
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this.timeLineUtil = null;
        }
        Control.prototype.destroy.call(this);
    };
    /**
   * 点击 Control 会触发
   */ _proto._onControlClick = function _onControlClick(e) {
        this._options.onClick == null ? void 0 : this._options.onClick.call(this._options, e);
    };
    return TimeLineControl;
}(Control);
/** 时间轴展示的是录像片段，只对回放有意义（渲染层的 `_needTimeLine` 也要求 `urlInfo.type === 'rec'`） */ TimeLineControl.supportedPlayTypes = [
    'rec',
    'cloudRec',
    'cloudRecord'
];

function _extends$5() {
    _extends$5 = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$5.apply(this, arguments);
}
function _inherits$5(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$5(subClass, superClass);
}
function _set_prototype_of$5(o, p) {
    _set_prototype_of$5 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$5(o, p);
}
/**
 * 播放结束后忽略 OSD 回写的静默期（毫秒）
 *
 * 断流结束时 SDK 不会立刻停掉 OSD 轮询（要让时间轴光标跟到画面最后一帧，见
 * api/_playbackRange.ts 的 OSD_SETTLE_MS = 2500），这些回写的时间早于区间末端，
 * 会把刚补满的进度拉回去。取值需覆盖该窗口。
 *
 * 用静默期而不是永久忽略：用户可能从时间轴点回区间内继续看，那条 seek 不经过
 * 进度条的 onChange，永久忽略会让进度条卡死不再更新。
 */ var PLAYBACK_END_SILENCE_MS = 3000;
/**
 * 读取录像片段的起止时间（毫秒）
 *
 * 录像列表是服务端原始返回、未做字段归一化，`begin/end` 与 `startTime/endTime`
 * 两套字段名在不同回放类型下都出现过，这里统一兼容。
 *
 * @param seg 录像片段
 * @param which 取起点还是终点
 */ function segMs(seg, which) {
    var _ref, _ref1;
    var value = which === 'start' ? (_ref = seg == null ? void 0 : seg.startTime) != null ? _ref : seg == null ? void 0 : seg.begin : (_ref1 = seg == null ? void 0 : seg.endTime) != null ? _ref1 : seg == null ? void 0 : seg.end;
    if (value === undefined || value === null || value === '') return NaN;
    if (typeof value === 'number') return value < 1e12 ? value * 1000 : value;
    return utilsTools.DateTime.toDate(value).getTime();
}
/**
 * 回放片段进度条控件（移动端）
 *
 * 只在设置了播放区间时渲染，范围是「当前录像片段 ∩ 播放区间」。
 * 区间内跨片段的定位由时间轴承担，这里只负责当前片段的精细拖动。
 * @category Control
 */ var SegmentProgressControl = /*#__PURE__*/ function(Control) {
    _inherits$5(SegmentProgressControl, Control);
    function SegmentProgressControl(options) {
        var _this;
        var _this__options_props, _this__options_props1;
        _this = Control.call(this, _extends$5({}, options, {
            tagName: 'div',
            controlType: 'block',
            classNameSuffix: 'segment-progress'
        })) || this, /** 播放区间（毫秒） */ _this._rangeBeginMs = 0, _this._rangeEndMs = 0, /** 区间内的录像片段，按起点升序 */ _this._segments = [], /** 当前片段下标，-1 表示不在任何片段内 */ _this._currentIndex = -1, _this._isDragging = false, /** 播放结束静默期的截止时刻（时间戳），此前忽略 OSD 回写 */ _this._silenceUntil = 0;
        _this._options = options;
        _this._render();
        // 区间通过 props 下发，避免主题异步渲染时错过初始化事件。
        // 区间只在初始化时设置，没有运行时变更入口
        _this._setRange((_this__options_props = _this._options.props) == null ? void 0 : _this__options_props.playbackRange);
        _this._setSegments(((_this__options_props1 = _this._options.props) == null ? void 0 : _this__options_props1.recordList) || []);
        _this.on(EVENTS.setAllDayRecTimes, function(records) {
            _this._setSegments(records || []);
            _this._syncSegment(true);
        });
        _this.on(EVENTS.getOSDTime, function(time) {
            if (!time || _this._isDragging) return;
            // 结束静默期内忽略回写，避免把补满的进度拉回（详见 PLAYBACK_END_SILENCE_MS）
            if (_this._silenceUntil > Date.now()) return;
            // OSD 如实跟随，不做 seek 过渡期的拦截或下限抑制：
            // 定位后 OSD 还会推几拍 seek 之前的位置，进度会先回到原处再跳到目标（跳两次），
            // 关键帧定位还可能让落点比目标早一秒（退一格）。这些与时间轴光标的表现一致，
            // 由 SDK 侧的定位行为决定，控件层不再单独补偿
            _this._syncCurrent(time * 1000);
        });
        // 区间播完时把完成度补到轨道末端。
        // 进度值来自 OSD 轮询，受轮询精度（1s）与服务端提前断流影响，通常停在末端之前
        // 若干秒（实测 1~5s）。时间轴光标停在真实最后一帧是对的，但进度条表达的是"完成度"，
        // 停在 87% 却提示"回放结束"会让人以为卡住，所以这里补满。
        // noMoreSegment 不补：那时播放停在无录像间隔，补满会谎报已看完整段
        _this.on(EVENTS.playbackEnd, function(data) {
            var _this__segments_this__currentIndex;
            if ((data == null ? void 0 : data.reason) !== 'reachRangeEnd' || _this._isDragging) return;
            var endMs = _this._currentIndex >= 0 ? (_this__segments_this__currentIndex = _this._segments[_this._currentIndex]) == null ? void 0 : _this__segments_this__currentIndex.endTime : _this._rangeEndMs;
            if (!Number.isFinite(endMs)) return;
            // 先开静默期再补满，否则紧随其后的收尾 OSD 会把进度拉回
            _this._silenceUntil = Date.now() + PLAYBACK_END_SILENCE_MS;
            _this._progress.setCurrent(endMs);
        });
        return _this;
    }
    var _proto = SegmentProgressControl.prototype;
    _proto._render = function _render() {
        var _this = this;
        this._progress = new SegmentProgress(this.$container, {
            onChange: function onChange(date) {
                // 用户主动定位即视为重新开始播放，立即解除结束静默，否则静默期内的回写被丢弃、
                // 进度条会停住不动
                _this._silenceUntil = 0;
                _this._options.onChange == null ? void 0 : _this._options.onChange.call(_this._options, date);
                _this.emit(EVENTS.control.timeLineChange, date);
            },
            onDragStart: function onDragStart() {
                _this._isDragging = true;
            },
            onDragEnd: function onDragEnd() {
                _this._isDragging = false;
            }
        });
        this._updateVisible();
    };
    /**
   * 设置播放区间
   * @param range 区间；null 表示解除约束
   */ _proto._setRange = function _setRange(range) {
        if ((range == null ? void 0 : range.begin) && (range == null ? void 0 : range.end)) {
            this._rangeBeginMs = utilsTools.DateTime.toDate(range.begin).getTime();
            this._rangeEndMs = utilsTools.DateTime.toDate(range.end).getTime();
        } else {
            this._rangeBeginMs = 0;
            this._rangeEndMs = 0;
        }
        this._updateVisible();
    };
    /**
   * 用区间裁剪录像片段
   * @param records 全天录像片段
   */ _proto._setSegments = function _setSegments(records) {
        var _this = this;
        if (!this._hasRange() || !Array.isArray(records)) {
            this._segments = [];
            return;
        }
        this._segments = records.map(function(seg) {
            return {
                startTime: segMs(seg, 'start'),
                endTime: segMs(seg, 'end')
            };
        }).filter(function(seg) {
            return !Number.isNaN(seg.startTime) && !Number.isNaN(seg.endTime) && seg.endTime > _this._rangeBeginMs && seg.startTime < _this._rangeEndMs;
        }).map(function(seg) {
            return {
                startTime: Math.max(seg.startTime, _this._rangeBeginMs),
                endTime: Math.min(seg.endTime, _this._rangeEndMs)
            };
        }).sort(function(a, b) {
            return a.startTime - b.startTime;
        });
    };
    /** 用当前进度重新定位所属片段 */ _proto._syncSegment = function _syncSegment(force) {
        if (force === void 0) force = false;
        if (force) this._currentIndex = -1;
        this._updateVisible();
    };
    /**
   * 按播放进度更新片段与进度
   * @param currentMs 当前播放时间（毫秒）
   */ _proto._syncCurrent = function _syncCurrent(currentMs) {
        if (!this._hasRange()) return;
        var index = this._segments.findIndex(function(seg) {
            return currentMs >= seg.startTime && currentMs < seg.endTime;
        });
        // 落在片段间隔时保持上一个片段的展示，等 SDK 层完成自动续播后再切换
        if (index === -1) {
            if (this._currentIndex === -1) this._fallbackToRange();
            this._progress.setCurrent(currentMs);
            return;
        }
        if (index !== this._currentIndex) {
            this._currentIndex = index;
            var seg = this._segments[index];
            this._progress.setSegment(seg.startTime, seg.endTime);
        }
        this._progress.setCurrent(currentMs);
    };
    /**
   * 没有可用片段信息时退化为整个区间，避免进度条空转
   *
   * 两个调用方（`_syncCurrent` 开头、`_updateVisible` 的 `visible` 分支）都已经
   * 判过 `_hasRange()`，这里不再重复判断。
   */ _proto._fallbackToRange = function _fallbackToRange() {
        this._progress.setSegment(this._rangeBeginMs, this._rangeEndMs);
    };
    _proto._hasRange = function _hasRange() {
        return this._rangeEndMs > this._rangeBeginMs;
    };
    _proto._updateVisible = function _updateVisible() {
        var visible = this._hasRange();
        this.$container.style.display = visible ? '' : 'none';
        if (visible && this._currentIndex === -1 && !this._segments.length) {
            this._fallbackToRange();
        }
    };
    _proto.destroy = function destroy() {
        var _this__progress;
        (_this__progress = this._progress) == null ? void 0 : _this__progress.destroy();
        Control.prototype.destroy.call(this);
    };
    return SegmentProgressControl;
}(Control);
/** 片段进度条拖动的是录像片段内的位置，只对回放有意义（另需移动端 + 已设置播放区间） */ SegmentProgressControl.supportedPlayTypes = [
    'rec',
    'cloudRec',
    'cloudRecord'
];

function _extends$4() {
    _extends$4 = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$4.apply(this, arguments);
}
function _inherits$4(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$4(subClass, superClass);
}
function _set_prototype_of$4(o, p) {
    _set_prototype_of$4 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$4(o, p);
}
function _type_of$1(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/**
 * 展示设备序列号控件
 * @category Control
 */ var Device = /*#__PURE__*/ function(Control) {
    _inherits$4(Device, Control);
    function Device(options) {
        var _this;
        _this = Control.call(this, _extends$4({}, options, {
            tagName: 'span',
            controlType: 'text',
            classNameSuffix: 'device'
        })) || this;
        _this._render();
        return _this;
    }
    var _proto = Device.prototype;
    _proto._render = function _render() {
        var _this___options_props;
        // 控件销毁后 $container 已被置空
        if (!this.$container) return;
        // deviceSerial 由播放地址解析而来（parseEzopenUrl 对它不做字符校验），
        // 这里只需要纯文本，用 textContent 从根上避免注入
        var $span = document.createElement('span');
        $span.className = PREFIX_CLASS + "-text " + PREFIX_CLASS + "-text-device";
        // props.urlInfo 的声明是 number | string | Record<string, unknown>，这里按播放地址解析结果收窄
        var urlInfo = (_this___options_props = this.__options.props) == null ? void 0 : _this___options_props.urlInfo;
        $span.textContent = this._splicingString(this.__options.deviceName, urlInfo == null ? void 0 : urlInfo.deviceSerial);
        this.$container.replaceChildren($span);
    };
    /**
   * 更新控件配置：播放地址变化后按新的 deviceSerial 重新渲染
   */ _proto.updateOptions = function updateOptions(options) {
        if (options === void 0) options = {};
        if (!options || (typeof options === "undefined" ? "undefined" : _type_of$1(options)) !== 'object') return;
        Control.prototype.updateOptions.call(this, options);
        if (options.urlInfo !== undefined && !options.props) {
            var props = _extends$4({}, this.__options.props || {}, {
                urlInfo: options.urlInfo
            });
            this.__options.props = props;
        }
        if (options.props || options.urlInfo !== undefined || options.deviceName !== undefined) {
            this._render();
        }
    };
    /**
   * 更新设备序列号
   * @param deviceSerial - 设备序列号
   * @param deviceName - 设备名称
   */ _proto.update = function update(deviceName, deviceSerial) {
        // 控件销毁后 $container 已被置空
        if (!this.$container) return;
        if (this.$container.querySelector("." + PREFIX_CLASS + "-text-device")) {
            var $span = this.$container.querySelector("." + PREFIX_CLASS + "-text-device");
            var text = this._splicingString(deviceName, deviceSerial);
            $span == null ? void 0 : $span.setAttribute('title', text);
            // 设备信息来自 getDeviceInfo 事件（接口/内核数据），同样走 textContent
            $span.textContent = text;
        }
    };
    _proto._splicingString = function _splicingString(deviceName, deviceSerial) {
        return "" + (deviceName || '') + (deviceSerial ? deviceName ? '(' + deviceSerial + ')' : "" + deviceSerial : '');
    };
    return Device;
}(Control);

/**
 * iconId → 控件构造器 的注册表
 *
 * 不再用 `Record<ControlType, typeof Control>` 抹平类型：保留每个键的**具体构造器类型**，
 * 这样 `new Controls['device'](opts)` 得到的是 `Device` 而不是基类 `Control`，
 * 主题侧把实例写入 `theme.controls.deviceControl` 时才不需要 `as any`。
 *
 * @remarks
 * 键是动态的调用点（如 `Controls[item.iconId]`）只能拿到构造器联合类型，
 * 实例化后仍是 `Control`，这是运行时查表的固有限制。
 */ var Controls = {
    play: Play,
    volume: Volume,
    device: Device,
    capturePicture: CapturePicture,
    ptz: Ptz,
    record: Record,
    talk: Talk,
    broadcast: Broadcast,
    aiChat: AIChat,
    live: Live,
    recDropdown: RecDropdown,
    recList: RecList,
    alarmMessage: AlarmMessage,
    zoom: Zoom,
    definition: Definition,
    fullscreen: Fullscreen,
    globalFullscreen: GlobalFullscreen,
    rec: Rec,
    speed: Speed,
    streamType: StreamType,
    date: DatePickerControl,
    time: TimePickerControl,
    // TimeLineOptions 继承自 @ezuikit/control-time-line 的 BaseTimeLineOptions，其 language 收窄为 'zh' | 'en'，
    // 与 ControlOptions.language（任意 string）构造签名不兼容；运行时行为一致，这里只做类型断言
    timeLine: TimeLineControl,
    segmentProgress: SegmentProgressControl
};

function _inherits$3(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$3(subClass, superClass);
}
function _set_prototype_of$3(o, p) {
    _set_prototype_of$3 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$3(o, p);
}
var RecFooter = /*#__PURE__*/ function(EventEmitter) {
    _inherits$3(RecFooter, EventEmitter);
    function RecFooter(container, options) {
        if (options === void 0) options = {
            hasDatePicker: true
        };
        var _this;
        _this = EventEmitter.call(this) || this;
        _this.options = options;
        _this.$container = container;
        _this.$popupContainer = document.createElement('div');
        _this.$popupContainer.classList.add("" + PREFIX_CLASS + "-rec-footer");
        _this.$container.appendChild(_this.$popupContainer);
        _this.$timeLineContainer = document.createElement('div');
        _this.$timeLineContainer.classList.add("" + PREFIX_CLASS + "-rec-footer-time-line");
        if (_this.options.hasDatePicker || _this.options.hasTimePicker) {
            _this.$popupContainer.appendChild(_this.$timeLineContainer);
            // 右侧容器: 放置时间选择器和日期选择器
            _this.$rightContainer = document.createElement('div');
            _this.$rightContainer.classList.add("" + PREFIX_CLASS + "-rec-footer-right");
            _this.$popupContainer.appendChild(_this.$rightContainer);
        }
        if (_this.options.hasTimePicker) {
            _this.$timePickerContainer = document.createElement('div');
            _this.$timePickerContainer.classList.add("" + PREFIX_CLASS + "-rec-footer-btn", "" + PREFIX_CLASS + "-rec-footer-time-picker");
            _this.$rightContainer.appendChild(_this.$timePickerContainer);
        }
        if (_this.options.hasDatePicker) {
            _this.$datePickerContainer = document.createElement('div');
            _this.$datePickerContainer.classList.add("" + PREFIX_CLASS + "-rec-footer-btn", "" + PREFIX_CLASS + "-rec-footer-date-picker");
            _this.$rightContainer.appendChild(_this.$datePickerContainer);
        }
        _this.$popupContainer.addEventListener('dblclick', function(e) {
            e.preventDefault();
            e.stopPropagation();
        });
        return _this;
    }
    var _proto = RecFooter.prototype;
    _proto.destroy = function destroy() {
        if (this.$datePickerContainer) {
            this.$datePickerContainer.remove();
            this.$datePickerContainer = null;
        }
        if (this.$timePickerContainer) {
            this.$timePickerContainer.remove();
            this.$timePickerContainer = null;
        }
        if (this.$rightContainer) {
            this.$rightContainer.remove();
            this.$rightContainer = null;
        }
        if (this.$timeLineContainer) {
            var _this_$timeLineContainer_remove, _this_$timeLineContainer;
            (_this_$timeLineContainer = this.$timeLineContainer) == null ? void 0 : (_this_$timeLineContainer_remove = _this_$timeLineContainer.remove) == null ? void 0 : _this_$timeLineContainer_remove.call(_this_$timeLineContainer);
            this.$timeLineContainer = null;
        }
        if (this.$popupContainer) {
            var _this_$popupContainer_remove, _this_$popupContainer;
            (_this_$popupContainer = this.$popupContainer) == null ? void 0 : (_this_$popupContainer_remove = _this_$popupContainer.remove) == null ? void 0 : _this_$popupContainer_remove.call(_this_$popupContainer);
            this.$popupContainer = null;
        }
        this.emit(EVENTS.theme.recFooterDestroy);
    };
    return RecFooter;
}(EventEmitter);

function _inherits$2(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$2(subClass, superClass);
}
function _set_prototype_of$2(o, p) {
    _set_prototype_of$2 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$2(o, p);
}
// interface MobileExtendOptions {
//   isMobile?: boolean;
//   //
//   className?: string;
//   /** 移动端竖屏, 全屏情况下不展示扩张，放置在 footer 中 */
//   controls: string[];
// }
// const MobileExtend_DEFAULT_Options = {
//   controls: MOBILE_EXTENDS,
// };
/**
 * 移动端扩展
 */ var MobileExtend = /*#__PURE__*/ function(EventEmitter) {
    _inherits$2(MobileExtend, EventEmitter);
    function MobileExtend($siblingContainer) {
        var _this;
        _this = EventEmitter.call(this) || this;
        _this._$siblingContainer = $siblingContainer;
        _this.render();
        return _this;
    }
    var _proto = MobileExtend.prototype;
    _proto.render = function render() {
        if (!this.$container) {
            this.$container = document.createElement('div');
            this.$container.classList.add("" + PREFIX_CLASS + "-mobile-extend");
            this._$siblingContainer.insertAdjacentElement == null ? void 0 : this._$siblingContainer.insertAdjacentElement.call(this._$siblingContainer, 'afterend', this.$container);
            // 移动端扩展面板容器
            this.$controlPanel = document.createElement('div');
            this.$controlPanel.classList.add("" + PREFIX_CLASS + "-mobile-extend-control-panel");
            this.$container.appendChild(this.$controlPanel);
            this.$content = document.createElement('div');
            this.$content.classList.add("" + PREFIX_CLASS + "-mobile-extend-control-content");
            this.$controlPanel.appendChild(this.$content);
            // 片段进度条紧贴播放控件下方，位于日期/回放类型那一行之前
            this.$segmentProgress = document.createElement('div');
            this.$segmentProgress.classList.add("" + PREFIX_CLASS + "-mobile-extend-segment-progress");
            this.$content.appendChild(this.$segmentProgress);
            this.$top = document.createElement('div');
            this.$top.classList.add("" + PREFIX_CLASS + "-mobile-extend-control-top");
            this.$content.appendChild(this.$top);
            this.$topLeft = document.createElement('div');
            this.$topLeft.classList.add("" + PREFIX_CLASS + "-mobile-extend-control-top-left");
            this.$top.appendChild(this.$topLeft);
            this.$topRight = document.createElement('div');
            this.$topRight.classList.add("" + PREFIX_CLASS + "-mobile-extend-control-top-right");
            this.$top.appendChild(this.$topRight);
        }
    };
    _proto.destroy = function destroy() {
        var _this_$container;
        (_this_$container = this.$container) == null ? void 0 : _this_$container.remove();
        this.emit(EVENTS.theme.mobileExtendDestroy);
    };
    return MobileExtend;
}(EventEmitter);

function _extends$3() {
    _extends$3 = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$3.apply(this, arguments);
}
function _inherits$1(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of$1(subClass, superClass);
}
function _set_prototype_of$1(o, p) {
    _set_prototype_of$1 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of$1(o, p);
}
var PAUSE_DEFAULT_OPTIONS = {};
/**
 * 暂停控件（仅在第一次非自动播放时可以点击播放）, 防止和放大有冲突
 * @category Control
 */ var Pause = /*#__PURE__*/ function(Control) {
    _inherits$1(Pause, Control);
    function Pause(options) {
        if (options === void 0) options = {};
        var _this;
        _this = Control.call(this, Object.assign({}, PAUSE_DEFAULT_OPTIONS, _extends$3({}, options, {
            tagName: 'div',
            controlType: 'block',
            classNameSuffix: 'pause'
        }))) || this, _this._timer = null, _this._timer2 = null, _this._timer3 = null, _this._firstFlag = false;
        _this._options = Object.assign({}, PAUSE_DEFAULT_OPTIONS, options);
        _this.$container.classList.add("" + PREFIX_CLASS + "-pause", "" + PREFIX_CLASS + "-hide");
        return _this;
    }
    var _proto = Pause.prototype;
    /**
   * 展示封面 这里不对 poster 进行缓存， 如果有值优先使用， 如果没有值优先使用 初始化传入的值
   */ _proto.show = function show(playing, always) {
        var _this = this;
        var _this_$container_classList, _this_$container;
        if (!this.$container) return;
        if (!this._firstFlag) {
            this._firstFlag = true;
        } else {
            this.$container.style.cssText += "pointer-events: none;";
        }
        if (playing) {
            this.$container.innerHTML = '<div class="' + PREFIX_CLASS + '-pause-circle">' + IconComponents.play() + "</div>";
        } else {
            this.$container.innerHTML = '<div class="' + PREFIX_CLASS + '-pause-circle">' + IconComponents.pause() + "</div>";
        }
        if (this._timer) {
            clearTimeout(this._timer);
            this._timer = null;
        }
        if (this._timer2) {
            clearTimeout(this._timer2);
            this._timer2 = null;
        }
        (_this_$container = this.$container) == null ? void 0 : (_this_$container_classList = _this_$container.classList) == null ? void 0 : _this_$container_classList.remove("" + PREFIX_CLASS + "-hide");
        this._timer = setTimeout(function() {
            var _this_$container_classList, _this_$container;
            if (_this._timer) {
                clearTimeout(_this._timer);
                _this._timer = null;
            }
            if (always) {
                return;
            }
            (_this_$container = _this.$container) == null ? void 0 : (_this_$container_classList = _this_$container.classList) == null ? void 0 : _this_$container_classList.add("" + PREFIX_CLASS + "-pause-transform");
            _this._timer2 = setTimeout(function() {
                var _this_$container_classList, _this_$container, _this_$container_classList1, _this_$container1;
                if (_this._timer2) {
                    clearTimeout(_this._timer2);
                    _this._timer2 = null;
                }
                (_this_$container = _this.$container) == null ? void 0 : (_this_$container_classList = _this_$container.classList) == null ? void 0 : _this_$container_classList.add("" + PREFIX_CLASS + "-hide");
                (_this_$container1 = _this.$container) == null ? void 0 : (_this_$container_classList1 = _this_$container1.classList) == null ? void 0 : _this_$container_classList1.remove("" + PREFIX_CLASS + "-pause-transform");
            }, 300);
        }, 10);
    };
    /**
   * 销毁
   */ _proto.destroy = function destroy() {
        if (this._timer) {
            clearTimeout(this._timer);
            this._timer = null;
        }
        if (this._timer2) {
            clearTimeout(this._timer2);
            this._timer2 = null;
        }
        if (this._timer3) {
            clearTimeout(this._timer3);
            this._timer3 = null;
        }
        this.hide();
        Control.prototype.destroy.call(this);
    };
    _proto._onControlClick = function _onControlClick(e) {
        var _this = this;
        e.stopPropagation();
        e.preventDefault();
        // 250ms 内点击多次， 默认是双击， 不触发点击播放, 移动端双击不会触发 click
        if (this._firstFlag) {
            if (this._timer3) {
                clearTimeout(this._timer3);
                this._timer3 = null;
                return;
            }
            this._timer3 = setTimeout(function() {
                if (_this._timer3) {
                    clearTimeout(_this._timer3);
                    _this._timer3 = null;
                }
                _this.emit(EVENTS.control.play, true, 'pause');
            }, 250);
        }
    };
    return Pause;
}(Control);

var _unmountedControls = function _unmountedControls(theme) {
    if (!theme.controls) {
        return;
    }
    // prettier-ignore
    var hasControls = Object.keys(theme.controls).length > 0 || theme._header || theme._footer;
    if (theme._interactiveResult) {
        // 清除 Header 和 Footer 的互动
        theme._interactiveResult.cleanup == null ? void 0 : theme._interactiveResult.cleanup.call(theme._interactiveResult);
        theme._interactiveResult = null;
    }
    if (hasControls) {
        theme.emit(EVENTS.control.beforeUnmountControls);
    }
    // unmounted Controls
    if (Object.keys(theme.controls).length > 0) {
        for(var key in theme.controls){
            var _theme_controls_key_destroy, _theme_controls_key;
            (_theme_controls_key = theme.controls[key]) == null ? void 0 : (_theme_controls_key_destroy = _theme_controls_key.destroy) == null ? void 0 : _theme_controls_key_destroy.call(_theme_controls_key);
        }
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        theme.controls = null;
    }
    // 销毁后同步置空引用：避免销毁后的 theme.loading / setPoster / zoom 等公共 setter
    // 继续访问已销毁控件（Control.destroy() 已清空 $container）
    if (theme._pauseControl) {
        theme._pauseControl.destroy == null ? void 0 : theme._pauseControl.destroy.call(theme._pauseControl);
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        theme._pauseControl = null;
    }
    if (theme._loadingControl) {
        theme._loadingControl.destroy == null ? void 0 : theme._loadingControl.destroy.call(theme._loadingControl);
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        theme._loadingControl = null;
    }
    if (theme.messageControl) {
        theme.messageControl.destroy == null ? void 0 : theme.messageControl.destroy.call(theme.messageControl);
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        theme.messageControl = null;
    }
    if (theme.posterControl) {
        theme.posterControl.destroy == null ? void 0 : theme.posterControl.destroy.call(theme.posterControl);
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        theme.posterControl = null;
    }
    if (theme._headerMoreControl) {
        theme._headerMoreControl.destroy == null ? void 0 : theme._headerMoreControl.destroy.call(theme._headerMoreControl);
        theme._headerMoreControl = null;
    }
    if (theme._footerMoreControl) {
        theme._footerMoreControl.destroy == null ? void 0 : theme._footerMoreControl.destroy.call(theme._footerMoreControl);
        theme._footerMoreControl = null;
    }
    if (theme._recFooter) {
        theme._recFooter.destroy();
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        theme._recFooter = null;
    }
    if (theme._mobileExtend) {
        theme._mobileExtend.destroy();
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        theme._mobileExtend = null;
    }
    if (theme._header) {
        theme._header.destroy();
        theme._header = null;
    }
    if (theme._footer) {
        theme._footer.destroy();
        theme._footer = null;
    }
    // 移除 header / footer 动画暂停监听（挂在 theme 上，需显式解绑）
    // 修复：此前只置空引用没有解绑，changeTheme 每调用一次就漏一个监听器，
    // 且引用被清掉后 _renderTheme 里的兜底解绑也永远不会执行
    if (theme._onPauseTimingFunc) {
        theme.removeListener(CLEAR_TIMER_HEADER_FOOTER_ANIMATION, theme._onPauseTimingFunc);
        theme._onPauseTimingFunc = null;
    }
    // 移除首帧同步监听（挂在 theme 上，需显式解绑，避免 changeTheme 累积）
    if (theme._onFirstFrameSync) {
        theme.removeListener(EVENTS.firstFrameDisplay, theme._onFirstFrameSync);
        theme._onFirstFrameSync = null;
    }
    if (hasControls) {
        theme.emit(EVENTS.control.unmountedControls);
    }
};

function _array_like_to_array$1(arr, len) {
    if (len == null || len > arr.length) len = arr.length;
    for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
    return arr2;
}
function asyncGeneratorStep$4(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator$4(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep$4(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep$4(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _create_for_of_iterator_helper_loose$1(o, allowArrayLike) {
    var it = typeof Symbol !== "undefined" && o[Symbol.iterator] || o["@@iterator"];
    if (it) return (it = it.call(o)).next.bind(it);
    if (Array.isArray(o) || (it = _unsupported_iterable_to_array$1(o)) || allowArrayLike) {
        if (it) o = it;
        var i = 0;
        return function() {
            if (i >= o.length) return {
                done: true
            };
            return {
                done: false,
                value: o[i++]
            };
        };
    }
    throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function _extends$2() {
    _extends$2 = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$2.apply(this, arguments);
}
function _ts_generator$4(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
function _unsupported_iterable_to_array$1(o, minLen) {
    if (!o) return;
    if (typeof o === "string") return _array_like_to_array$1(o, minLen);
    var n = Object.prototype.toString.call(o).slice(8, -1);
    if (n === "Object" && o.constructor) n = o.constructor.name;
    if (n === "Map" || n === "Set") return Array.from(n);
    if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array$1(o, minLen);
}
// 需要权限的控件
var AUTH_KEY = [
    'ptz',
    'aiChat',
    'live',
    'recDropdown',
    'alarmMessage',
    'broadcast'
];
/**
 * 校验控件是否支持当前播放类型，不支持只提示、**不阻止渲染**
 *
 * 之所以只提示：控件能否真正工作还取决于设备能力与 SDK 层实现，主题层没有足够信息
 * 直接判死；而模板可能来自开放平台配置（`getThemeData` 远程拉取）或开发者自定义的
 * `themeData`，直接隐藏会让人无从排查。
 *
 * `theme.playType` 为空串（地址判不出类型，如 rtmp / webrtc / 地址未设置）时整体跳过校验。
 *
 * @param theme - Theme
 * @param iconId - 控件 iconId
 * @param ControlClass - 控件类，读其静态 `supportedPlayTypes`
 */ function _checkPlayTypeSupport(theme, iconId, ControlClass) {
    var playType = theme.playType;
    if (!playType || ControlClass.supportsPlayType(playType)) return;
    var supported = ControlClass.supportedPlayTypes;
    // prettier-ignore
    theme.logger.warn("[" + iconId + '] control does not support playType "' + playType + '" (supported: ' + supported.join(', ') + "). It is still rendered, but may not work as expected.");
    theme.emit(EVENTS.control.unsupportedPlayType, iconId, playType, supported);
}
/**
 * 构建传给控件的播放器状态快照
 *
 * `_renderTheme` 创建控件时使用；运行期配置变化（`_updateControlsOptions`）也会重新生成一份，
 * 让 `props` 相关的控件拿到最新的 `url` / `urlInfo` / `playType` 等状态。
 */ function _getThemeProps(theme, overrides) {
    if (overrides === void 0) overrides = {};
    var props = THEME_PROPS.reduce(function(acc, cur) {
        if (cur === 'url') {
            acc[cur] = theme.url || theme.options.url || '';
        } else {
            acc[cur] = theme[cur];
        }
        return acc;
    }, {});
    // 由于 resize 改变有延时（节流）， 第一次渲染时， 宽度高度可能为 0， 需要手动设置一下
    if (props.width === 0) {
        var _ref;
        var _theme_$container;
        props.width = Math.floor((_ref = (_theme_$container = theme.$container) == null ? void 0 : _theme_$container.clientWidth) != null ? _ref : 0);
    }
    if (props.height === 0) {
        var _ref1;
        var _theme_$container1;
        props.height = Math.floor((_ref1 = (_theme_$container1 = theme.$container) == null ? void 0 : _theme_$container1.clientHeight) != null ? _ref1 : 0);
    }
    return _extends$2({}, props, overrides);
}
/**
 * 渲染主题
 * @param $container - 控件渲染节点
 * @param btnList - 控件按钮列表
 */ // prettier-ignore
function _renderControls(theme, $container, btnList, props) {
    if (props === void 0) props = {};
    if (theme.$container) {
        for(var _iterator = _create_for_of_iterator_helper_loose$1(btnList), _step; !(_step = _iterator()).done;){
            var item = _step.value;
            var _theme_options_mobileExtendOptions, // 在移动端支持扩展和窗口区域渲染
            _theme_options_mobileExtendOptions_controls, _theme_options_mobileExtendOptions1;
            if (((((_theme_options_mobileExtendOptions = theme.options.mobileExtendOptions) == null ? void 0 : _theme_options_mobileExtendOptions.controls) || []).includes(item.iconId) && item.iconId !== "ptz" || ((_theme_options_mobileExtendOptions1 = theme.options.mobileExtendOptions) == null ? void 0 : (_theme_options_mobileExtendOptions_controls = _theme_options_mobileExtendOptions1.controls) == null ? void 0 : _theme_options_mobileExtendOptions_controls.includes('rec')) && REC_GROUP.includes(item.iconId) // 移动端模式下，不渲染在header 中控件， 需要移动到mobileExtend中
            ) && Utils.isMobile || [
                "recList"
            ].includes(item.iconId) && Utils.isMobile) {
                continue;
            }
            if (REC_GROUP.includes(item.iconId) && theme._header) {
                _renderRecType(theme, theme._header.$right, item.iconId, props);
                continue;
            }
            if (DEVICE_INFO_GROUP.includes(item.iconId)) {
                if (theme.options.deviceOptions !== null) {
                    var _theme_controls;
                    if (!((_theme_controls = theme.controls) == null ? void 0 : _theme_controls["deviceControl"])) {
                        var _theme_urlInfo, _theme_urlInfo1, _theme_options;
                        // eslint-disable-next-line @typescript-eslint/dot-notation, new-cap, @typescript-eslint/no-unsafe-argument
                        theme.controls["deviceControl"] = new Controls["device"](_extends$2({
                            rootContainer: theme.$container,
                            getPopupContainer: function getPopupContainer() {
                                return $container;
                            },
                            playType: theme.playType,
                            language: theme.options.language,
                            locales: theme.i18n.translations,
                            type: theme.options.type,
                            deviceSerial: (_theme_urlInfo = theme.urlInfo) == null ? void 0 : _theme_urlInfo.deviceSerial,
                            channelNo: (_theme_urlInfo1 = theme.urlInfo) == null ? void 0 : _theme_urlInfo1.channelNo
                        }, ((_theme_options = theme.options) == null ? void 0 : _theme_options["deviceOptions"]) || {}, {
                            props: props
                        }));
                        theme.emit(EVENTS.control.deviceControlInit);
                        _checkPlayTypeSupport(theme, item.iconId, Controls["device"]);
                    }
                }
                continue;
            }
            // footer
            if (Controls[item.iconId]) {
                if (theme.options["" + item.iconId + "Options"] !== null) {
                    var _theme_urlInfo2, _theme_urlInfo3, _theme_options1;
                    if (theme.options.sdkType === 'custom' && [
                        "alarmMessage",
                        "broadcast"
                    ].includes(item.iconId)) {
                        continue;
                    }
                    // iconId 是运行时查表值，构造器只能拿到「所有控件的联合类型」，实例化结果因此被擦成基类 Control；
                    // 这里的目标键同样是模板字符串，TS 无法把「key ↔ 类」对应起来，属于动态注册表的固有限制，
                    // 用一次局部断言换取其它位置的强类型（读取端已按 ThemeControlsMap 收窄）。
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
                    theme.controls["" + item.iconId + "Control"] = new Controls[item.iconId](_extends$2({
                        rootContainer: theme.$container,
                        getPopupContainer: function getPopupContainer() {
                            return $container;
                        },
                        language: theme.options.language || "zh",
                        locales: theme.i18n.translations
                    }, AUTH_KEY.includes(item.iconId) ? {
                        env: theme.options.env,
                        accessToken: theme.options.accessToken,
                        token: theme.options.token,
                        deviceSerial: (_theme_urlInfo2 = theme.urlInfo) == null ? void 0 : _theme_urlInfo2.deviceSerial,
                        channelNo: (_theme_urlInfo3 = theme.urlInfo) == null ? void 0 : _theme_urlInfo3.channelNo,
                        urlInfo: theme.urlInfo
                    } : {}, {
                        PLAY_TYPE: theme.options.type,
                        sdkType: theme.options.sdkType
                    }, ((_theme_options1 = theme.options) == null ? void 0 : _theme_options1["" + item.iconId + "Options"]) || {}, {
                        props: props
                    }));
                    // iconId 已由 Controls 查表校验过，这里必然能取到对应的初始化事件名
                    theme.emit(CONTROL_INIT_EVENTS["" + item.iconId + "ControlInit"]);
                    _checkPlayTypeSupport(theme, item.iconId, Controls[item.iconId]);
                }
            } else {
                theme.logger.warn("[" + item.iconId + "] control does not exist");
            }
        }
    }
}
function _renderTheme(theme, data) {
    return _async_to_generator$4(function() {
        var _ref, _theme_posterControl, _filterThemeData_header, _filterThemeData_footer, _theme_urlInfo, _theme_playbackRange, _theme_playbackRange1, _theme_options_mobileExtendOptions_controls, _theme_options_mobileExtendOptions, themeData, filterThemeData, props, _$_filterLeftRightControls, leftBtns, rightBtns, _theme_controls, _theme_controls1, _$_filterLeftRightControls1, leftBtns1, rightBtns1, list, _needTimeLine, _hasPlaybackRange, _needDatePicker, hasPtz, _theme_options_mobileExtendOptions1, _theme_options_mobileExtendOptions2, _theme_options_mobileExtendOptions3, _theme_options_mobileExtendOptions4, _theme_controls2, _theme_options_mobileExtendOptions5, _theme_options_mobileExtendOptions_controls1, _theme_options_mobileExtendOptions6, _ref1, _filterThemeData_header1, _filterThemeData_footer1, _theme_options;
        return _ts_generator$4(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        getThemeData(theme, data)
                    ];
                case 1:
                    themeData = _state.sent();
                    // 异步获取主题数据期间可能已 destroy()，避免在已释放的 theme 上继续渲染/emit
                    if (theme.destroyed) return [
                        2
                    ];
                    _unmountedControls(theme);
                    if (Object.prototype.toString.call(themeData) !== '[object Object]') {
                        // 主题空
                        return [
                            2
                        ];
                    }
                    if (theme.options.loadingOptions !== null) {
                        theme._loadingControl = new Loading(_extends$2({
                            language: theme.options.language,
                            locales: theme.i18n.translations
                        }, theme.options.loadingOptions || {}, {
                            getPopupContainer: function getPopupContainer() {
                                return theme.$container;
                            }
                        }));
                    }
                    if (theme.options.pauseOptions !== null) {
                        theme._pauseControl = new Pause(_extends$2({
                            language: theme.options.language,
                            locales: theme.i18n.translations
                        }, theme.options.pauseOptions || {}, {
                            getPopupContainer: function getPopupContainer() {
                                return theme.contentControl.$wrapper;
                            }
                        }));
                        if (!theme.options.autoPlay) {
                            theme._pauseControl.show(false, true);
                        }
                    }
                    if (theme.options.messageOptions !== null) {
                        theme.messageControl = new Message(_extends$2({
                            rootContainer: theme.$container
                        }, theme.options.messageOptions || {}, {
                            getPopupContainer: function getPopupContainer() {
                                return theme.contentControl.$wrapper;
                            }
                        }));
                    }
                    if (theme.options.posterOptions !== null) {
                        theme.posterControl = new Poster(_extends$2({}, theme.options.posterOptions || {}, {
                            getPopupContainer: function getPopupContainer() {
                                return theme.contentControl.$video;
                            }
                        }));
                    }
                    theme.controls = {}; // 防止为 null
                    theme.emit(EVENTS.control.beforeMountControls);
                    filterThemeData = _filterControls(themeData);
                    theme._themeData = filterThemeData;
                    if (filterThemeData.poster) {
                        theme.setPoster(filterThemeData.poster);
                    }
                    if (!theme._playing) (_theme_posterControl = theme.posterControl) == null ? void 0 : _theme_posterControl.show();
                    props = _getThemeProps(theme);
                    if (filterThemeData.header) {
                        theme._header = new Header({
                            getPopupContainer: function getPopupContainer() {
                                return theme.$container;
                            },
                            color: filterThemeData.header.color,
                            activeColor: filterThemeData.header.activeColor,
                            backgroundColor: filterThemeData.header.backgroundColor
                        });
                        // prettier-ignore
                        _$_filterLeftRightControls = _filterLeftRightControls(filterThemeData.header.btnList || []), leftBtns = _$_filterLeftRightControls[0], rightBtns = _$_filterLeftRightControls[1];
                        _renderControls(theme, theme._header.$left, leftBtns, props);
                        _renderControls(theme, theme._header.$right, rightBtns, props);
                    }
                    if (filterThemeData.footer) {
                        // prettier-ignore
                        theme._footer = new Footer({
                            getPopupContainer: function getPopupContainer() {
                                return theme.$container;
                            },
                            color: filterThemeData.footer.color,
                            activeColor: filterThemeData.footer.activeColor,
                            backgroundColor: filterThemeData.footer.backgroundColor
                        });
                        // prettier-ignore
                        if ((theme._header || theme._footer) && (filterThemeData == null ? void 0 : filterThemeData.autoFocus) !== 0) {
                            // 监听鼠标移动 , header 和 footer 的交互和动画
                            // prettier-ignore
                            theme._interactiveResult = interactiveHF(theme.$container, ((themeData == null ? void 0 : themeData.autoFocus) || 3) * 1000, function(open) {
                                theme.emit(EVENTS.control.controlsBarOpenChange, open);
                            });
                            // 当移动端 picker 控件打开时需要关闭动画（定时器）
                            // 暂停 header footer 的动画(定时器)
                            // 旧监听的解绑统一在 _unmountedControls 里做（本函数开头已无条件调用过），
                            // 这里不再重复判断
                            theme._onPauseTimingFunc = function(open) {
                                if (open) {
                                    var _theme__interactiveResult_clearTimeout, _theme__interactiveResult;
                                    (_theme__interactiveResult = theme._interactiveResult) == null ? void 0 : (_theme__interactiveResult_clearTimeout = _theme__interactiveResult.clearTimeout) == null ? void 0 : _theme__interactiveResult_clearTimeout.call(_theme__interactiveResult);
                                } else {
                                    if (theme._playing) {
                                        var _theme__interactiveResult_setTimeoutShow, _theme__interactiveResult1;
                                        (_theme__interactiveResult1 = theme._interactiveResult) == null ? void 0 : (_theme__interactiveResult_setTimeoutShow = _theme__interactiveResult1.setTimeoutShow) == null ? void 0 : _theme__interactiveResult_setTimeoutShow.call(_theme__interactiveResult1);
                                    }
                                }
                            };
                            theme.on(CLEAR_TIMER_HEADER_FOOTER_ANIMATION, theme._onPauseTimingFunc);
                            // 每次切换主题时， 重新设置一次, 因为主题可能是异步渲染的
                            theme._onPauseTimingFunc(!theme._playing);
                        }
                        // 一开始音量控件禁用（只有第一次， 再次切换主题不做变化）， 待收到音频信息（audioInfo）后取消禁用
                        if ((_theme_controls = theme.controls) == null ? void 0 : _theme_controls.volumeControl) {
                            theme.controls.volumeControl.disabled = true;
                        }
                        if (((_theme_controls1 = theme.controls) == null ? void 0 : _theme_controls1.globalFullscreenControl) && !theme.playing) {
                            theme.controls.globalFullscreenControl.disabled = true;
                        }
                        _$_filterLeftRightControls1 = _filterLeftRightControls(filterThemeData.footer.btnList || []), leftBtns1 = _$_filterLeftRightControls1[0], rightBtns1 = _$_filterLeftRightControls1[1];
                        _renderControls(theme, theme._footer.$left, leftBtns1, props);
                        _renderControls(theme, theme._footer.$right, rightBtns1, props);
                    }
                    list = [].concat(((_filterThemeData_header = filterThemeData.header) == null ? void 0 : _filterThemeData_header.btnList) || [], (_ref = (_filterThemeData_footer = filterThemeData.footer) == null ? void 0 : _filterThemeData_footer.btnList) != null ? _ref : []);
                    // FIXME: 这个逻辑实际上是有问题的
                    _needTimeLine = list.some(function(item) {
                        return REC_GROUP.includes(item.iconId) || item.iconId === 'recDropdown';
                    }) && ((_theme_urlInfo = theme.urlInfo) == null ? void 0 : _theme_urlInfo.type) === 'rec';
                    _hasPlaybackRange = !!((_theme_playbackRange = theme.playbackRange) == null ? void 0 : _theme_playbackRange.begin) && !!((_theme_playbackRange1 = theme.playbackRange) == null ? void 0 : _theme_playbackRange1.end);
                    _needDatePicker = theme.options.dateOptions !== null;
                    theme.$container.classList.remove("" + PREFIX_CLASS + "-has-time-line");
                    // PC 单独渲染timeLine
                    if (!Utils.isMobile && !(theme.options.timeLineOptions === null || theme.options.disabledTimeLine) && _needTimeLine) {
                        theme._recFooter = new RecFooter(theme.$container, {
                            hasDatePicker: _needDatePicker,
                            hasTimePicker: theme.options.timeOptions !== null
                        });
                        // 放置在 timeline 前面是为了防止 时间轴宽度设置后导致 图标按钮被挤出 footer
                        if (_needDatePicker) {
                            _renderDatePicker(theme, theme._recFooter.$datePickerContainer, props);
                        }
                        if (theme.options.timeOptions !== null) {
                            _renderTimePicker(theme, theme._recFooter.$timePickerContainer, props);
                        }
                        //
                        _renderTimeLine(theme, theme._recFooter.$timeLineContainer, props);
                        if (theme._footer) {
                            theme._footer.$container.style.cssText += "bottom: 36px;";
                            theme.$container.classList.add("" + PREFIX_CLASS + "-has-time-line");
                        }
                    }
                    // 移动端扩展
                    if (Utils.isMobile && ((_theme_options_mobileExtendOptions = theme.options.mobileExtendOptions) == null ? void 0 : (_theme_options_mobileExtendOptions_controls = _theme_options_mobileExtendOptions.controls) == null ? void 0 : _theme_options_mobileExtendOptions_controls.length)) {
                        hasPtz = list.some(function(item) {
                            return item.iconId === 'ptz';
                        });
                        if (hasPtz || _needTimeLine) {
                            theme._mobileExtend = new MobileExtend(theme.$container);
                            // 播放区间约束下渲染片段进度条（紧贴播放控件下方）
                            if (_hasPlaybackRange && theme.options.segmentProgressOptions !== null && ((_theme_options_mobileExtendOptions1 = theme.options.mobileExtendOptions) == null ? void 0 : _theme_options_mobileExtendOptions1.controls.includes('segmentProgress')) && _needTimeLine) {
                                _renderSegmentProgress(theme, theme._mobileExtend.$segmentProgress, props);
                            }
                            if (_needDatePicker && ((_theme_options_mobileExtendOptions2 = theme.options.mobileExtendOptions) == null ? void 0 : _theme_options_mobileExtendOptions2.controls.includes('date')) && _needTimeLine) {
                                _renderDatePicker(theme, theme._mobileExtend.$topLeft, props);
                            }
                            if (theme.options.timeOptions !== null && ((_theme_options_mobileExtendOptions3 = theme.options.mobileExtendOptions) == null ? void 0 : _theme_options_mobileExtendOptions3.controls.includes('time')) && _needTimeLine) {
                                _renderTimePicker(theme, theme._mobileExtend.$topLeft, props);
                            }
                            // 回放类型切换正常渲染，用户点击后由 SDK 层在 recDropdownChange 事件中自行处理
                            if (theme.options.recOptions !== null && ((_theme_options_mobileExtendOptions4 = theme.options.mobileExtendOptions) == null ? void 0 : _theme_options_mobileExtendOptions4.controls.includes('rec')) && _needTimeLine) {
                                [].concat(((_filterThemeData_header1 = filterThemeData.header) == null ? void 0 : _filterThemeData_header1.btnList) || [], (_ref1 = (_filterThemeData_footer1 = filterThemeData.footer) == null ? void 0 : _filterThemeData_footer1.btnList) != null ? _ref1 : []).forEach(function(item) {
                                    var _theme__mobileExtend;
                                    if (REC_GROUP.includes(item.iconId)) _renderRecType(theme, (_theme__mobileExtend = theme._mobileExtend) == null ? void 0 : _theme__mobileExtend.$topRight, item.iconId, props);
                                });
                            }
                            // 移动端：在 rec 控件旁渲染 alarmMessage 按钮
                            if (theme.options.alarmMessageOptions !== null && !((_theme_controls2 = theme.controls) == null ? void 0 : _theme_controls2['alarmMessageControl']) && theme.options.sdkType === 'base') {
                                // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
                                theme.controls['alarmMessageControl'] = new Controls['alarmMessage'](_extends$2({
                                    rootContainer: theme.$container,
                                    getPopupContainer: function getPopupContainer() {
                                        var _theme__mobileExtend;
                                        return (_theme__mobileExtend = theme._mobileExtend) == null ? void 0 : _theme__mobileExtend.$topRight;
                                    },
                                    language: theme.options.language || 'zh',
                                    locales: theme.i18n.translations,
                                    sdkType: theme.options.sdkType,
                                    urlInfo: theme.urlInfo
                                }, ((_theme_options = theme.options) == null ? void 0 : _theme_options.alarmMessageOptions) || {}, {
                                    props: props
                                }));
                                theme.emit(EVENTS.control.alarmMessageControlInit);
                                _checkPlayTypeSupport(theme, 'alarmMessage', Controls['alarmMessage']);
                            }
                            if ((theme.options.timeLineOptions !== null || !theme.options.disabledTimeLine) && ((_theme_options_mobileExtendOptions5 = theme.options.mobileExtendOptions) == null ? void 0 : _theme_options_mobileExtendOptions5.controls.includes('timeLine')) && _needTimeLine) {
                                _renderTimeLine(theme, theme._mobileExtend.$content, props);
                            }
                            if (Utils.isMobile && ((_theme_options_mobileExtendOptions6 = theme.options.mobileExtendOptions) == null ? void 0 : (_theme_options_mobileExtendOptions_controls1 = _theme_options_mobileExtendOptions6.controls) == null ? void 0 : _theme_options_mobileExtendOptions_controls1.includes('ptz')) && hasPtz && theme.controls.ptzControl) {
                                theme.controls.ptzControl.renderMobileExtend(theme._mobileExtend.$content);
                            }
                        }
                    }
                    theme.emit(EVENTS.control.mountedControls);
                    if (!theme.playing) theme._disabled(true);
                    // 同步 loading 状态（修复：_loadingControl 创建前设置的 loading=true 不生效的问题）
                    if (theme._loading && theme._loadingControl) {
                        theme._loadingControl.show();
                    }
                    _controlEventemitter(theme);
                    return [
                        2
                    ];
            }
        });
    })();
}
var _renderTimeLine = function _renderTimeLine(theme, container, props) {
    if (props === void 0) props = {};
    if (!theme.controls.timeLineControl && theme.options.timeLineOptions !== null) {
        var _ref;
        var _theme_urlInfo, _theme_urlInfo1, _theme_options_timeLineOptions;
        // timeLine 的构造签名因 language 收窄无法与 Control 对齐（见 Controls/index.ts 的说明），
        // 注册表里已断言为 typeof Control，实例化结果需再断言回具体类型
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        theme.controls.timeLineControl = new Controls['timeLine'](_extends$2({
            getPopupContainer: function getPopupContainer() {
                return container;
            },
            language: theme.options.language,
            locales: theme.i18n.translations,
            coverQuery: ((_theme_urlInfo = theme.urlInfo) == null ? void 0 : _theme_urlInfo.validateCode) ? "decodekey=" + ((_theme_urlInfo1 = theme.urlInfo) == null ? void 0 : _theme_urlInfo1.validateCode) : ''
        }, theme.options.timeLineOptions || {}, {
            showSectionIcon: theme.options.recListOptions !== null ? (_ref = (_theme_options_timeLineOptions = theme.options.timeLineOptions) == null ? void 0 : _theme_options_timeLineOptions.showSectionIcon) != null ? _ref : true : true,
            props: props
        }));
        theme.emit(EVENTS.control.timeLineControlInit);
        _checkPlayTypeSupport(theme, 'timeLine', Controls['timeLine']);
    }
};
var _renderSegmentProgress = function _renderSegmentProgress(theme, container, props) {
    if (props === void 0) props = {};
    if (!theme.controls.segmentProgressControl && theme.options.segmentProgressOptions !== null) {
        var _theme_options;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        theme.controls.segmentProgressControl = new Controls['segmentProgress'](_extends$2({
            rootContainer: theme.$container,
            getPopupContainer: function getPopupContainer() {
                return container;
            },
            language: theme.options.language,
            locales: theme.i18n.translations
        }, ((_theme_options = theme.options) == null ? void 0 : _theme_options["segmentProgressOptions"]) || {}, {
            props: props
        }));
        theme.emit(EVENTS.control.segmentProgressControlInit);
        _checkPlayTypeSupport(theme, 'segmentProgress', Controls['segmentProgress']);
    }
};
var _renderDatePicker = function _renderDatePicker(theme, container, props) {
    if (props === void 0) props = {};
    if (!theme.controls.dateControl && theme.options.dateOptions !== null) {
        var _theme_options;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        theme.controls.dateControl = new Controls['date'](_extends$2({
            getPopupContainer: function getPopupContainer() {
                return container;
            },
            language: theme.options.language,
            locales: theme.i18n.translations
        }, ((_theme_options = theme.options) == null ? void 0 : _theme_options["dateOptions"]) || {}, {
            props: props
        }));
        theme.emit(EVENTS.control.dateControlInit);
        _checkPlayTypeSupport(theme, 'date', Controls['date']);
    }
};
var _renderTimePicker = function _renderTimePicker(theme, container, props) {
    if (props === void 0) props = {};
    if (!theme.controls.timeControl && theme.options.timeOptions !== null) {
        var _theme_options;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        theme.controls.timeControl = new Controls['time'](_extends$2({
            getPopupContainer: function getPopupContainer() {
                return container;
            },
            language: theme.options.language,
            locales: theme.i18n.translations
        }, ((_theme_options = theme.options) == null ? void 0 : _theme_options["timeOptions"]) || {}, {
            props: props
        }));
        theme.emit(EVENTS.control.timeControlInit);
        _checkPlayTypeSupport(theme, 'time', Controls['time']);
    }
};
var _renderRecType = function _renderRecType(theme, container, playType, props) {
    if (props === void 0) props = {};
    var _theme_controls, _theme_controls1, _theme_controls2;
    if (!((_theme_controls = theme.controls) == null ? void 0 : _theme_controls['recControl']) && theme.options.recOptions !== null && container) {
        var _theme_options;
        // eslint-disable-next-line @typescript-eslint/dot-notation, new-cap, @typescript-eslint/no-unsafe-argument
        theme.controls['recControl'] = new Controls['rec'](_extends$2({
            getPopupContainer: function getPopupContainer() {
                return container;
            },
            playType: theme.playType,
            language: theme.options.language,
            locales: theme.i18n.translations
        }, ((_theme_options = theme.options) == null ? void 0 : _theme_options["recOptions"]) || {}, {
            props: props
        }));
        theme.emit(EVENTS.control.recControlInit);
        _checkPlayTypeSupport(theme, 'rec', Controls['rec']);
    }
    if ((_theme_controls1 = theme.controls) == null ? void 0 : _theme_controls1['recControl']) ((_theme_controls2 = theme.controls) == null ? void 0 : _theme_controls2['recControl']).addRecType(playType);
};

/**
 * 布局溢出（More 收纳）与响应式尺寸分档的**纯函数**模块。
 *
 * @remarks
 * 这些函数只做「计算 / 判定」，不含任何 DOM 副作用，因此可以在没有布局引擎的环境（如 jsdom）
 * 中被完整单元测试。`theme.ts` 中的命令式外壳（读取 `clientWidth`、增删 class、创建 More、
 * 搬移控件）负责副作用，具体的判定逻辑全部下沉到这里。
 */ /**
 * 一次 classList 变更集合：需要添加与需要移除的类名。
 */ /**
 * 根据尺寸计算某一维度（宽或高）需要增删的响应式档位类名。
 *
 * 档位规则：
 * - `(280, 375]` → medium
 * - `(200, 280]` → small
 * - `<= 200` → mini
 * - 其它（> 375）→ 无档位（移除全部）
 *
 * @param size 尺寸（px）
 * @param axis `'width'` 或 `'height'`
 * @param prefix 类名前缀（如 `ezplayer`）
 */ function computeDimensionClasses(size, axis, prefix) {
    var medium = prefix + "-medium-" + axis;
    var small = prefix + "-small-" + axis;
    var mini = prefix + "-mini-" + axis;
    var add = [];
    var remove = [];
    if (size > 280 && size <= 375) {
        add.push(medium);
        remove.push(small, mini);
    } else if (size > 200 && size <= 280) {
        add.push(small);
        remove.push(medium, mini);
    } else {
        if (size <= 200) {
            add.push(mini);
        } else {
            remove.push(mini);
        }
        remove.push(small, medium);
    }
    return {
        add: add,
        remove: remove
    };
}
/**
 * 计算宽、高两个维度的响应式档位类名增删集合。
 * @param width 容器宽度（px）
 * @param height 容器高度（px）
 * @param prefix 类名前缀
 */ function computeSizeClasses(width, height, prefix) {
    var w = computeDimensionClasses(width, 'width', prefix);
    var h = computeDimensionClasses(height, 'height', prefix);
    return {
        add: [].concat(w.add, h.add),
        remove: [].concat(w.remove, h.remove)
    };
}
/**
 * header 左右控件宽度之和 + 30 是否超过容器宽度 —— 超过则需要显示 More。
 */ function shouldShowHeaderMore(width, leftWidth, rightWidth) {
    return leftWidth + rightWidth + 30 > width;
}
/**
 * header 剩余空间是否 > 100 —— 足够则可以移除 More，把控件放回工具栏。
 */ function shouldRemoveHeaderMore(width, leftWidth, rightWidth) {
    return width - leftWidth - rightWidth > 100;
}
/**
 * footer 剩余空间是否 < 16 —— 不足则需要把控件收拢进 More。
 */ function shouldCollapseFooter(width, leftWidth, rightWidth) {
    return width - leftWidth - rightWidth < 16;
}
/**
 * footer 从 More 中释放控件时的展开阈值。
 *
 * 基准为 50；当 More 中已有控件时，加上首个控件宽度（保持与历史实现一致的运算与兜底：
 * `50 + firstItemWidth || 0`）。
 * @param firstItemWidth More 列表中第一个控件的宽度；未提供表示 More 为空。
 */ function computeFooterExpandOffset(firstItemWidth) {
    var base = 50;
    if (firstItemWidth === undefined) return base;
    return base + firstItemWidth || 0;
}
/**
 * footer 剩余空间是否足够把一个控件从 More 释放回工具栏。
 */ function shouldExpandFooter(width, leftWidth, rightWidth, offset) {
    return width - leftWidth - rightWidth > offset;
}

/**
 * 归一化用户 ECDH 启用意愿
 *   严格布尔判定：true → 启用，其他（含缺失、false、undefined）→ 不启用
 *
 * 业务侧使用：
 *   new EZUIKitPlayer({ useEcdh: true })
 *
 * @param v 用户传入的 opts.useEcdh 值
 */ function normalizeEcdhIntent(v) {
    return v === true;
}
/**
 * 把能力集字段归一化为数字数组
 *   - 数组         : 元素逐个 Number() → 过滤 NaN
 *   - 字符串       : "1" / "1,2" / "1，2" 按 , 或 中文逗号 切分 → Number()
 *   - 数字         : 包成单元素数组
 *   - 其他 / 缺失  : 空数组
 *
 * 服务端实测返回（open.ys7.com /api/lapp/device/capacity）：
 *   支持预览:                "support_ecdh_v2": "1"
 *   支持预览+回放:            "support_ecdh_v2": "1,2"
 *   多数设备:                (字段缺失)
 */ function normalizeCapArray(cap) {
    if (cap === undefined || cap === null || cap === '') return [];
    if (Array.isArray(cap)) {
        return cap.map(function(v) {
            return Number(v);
        }).filter(function(v) {
            return !Number.isNaN(v);
        });
    }
    if (typeof cap === 'string') {
        return cap.split(/[,，]/).map(function(s) {
            return s.trim();
        }).filter(function(s) {
            return s !== '';
        }).map(function(s) {
            return Number(s);
        }).filter(function(v) {
            return !Number.isNaN(v);
        });
    }
    if (typeof cap === 'number') {
        return Number.isNaN(cap) ? [] : [
            cap
        ];
    }
    return [];
}
/**
 * 判定设备能力集是否支持指定的 ECDH 场景值
 *
 * 判定规则：
 *   1. 归一化后为空 → 不支持（保守策略）
 *   2. 包含 0 → 一票否决，即使同时包含其他值也不启用
 *      （0 = 服务端明确标记「设备不支持 ECDH」）
 *   3. 包含 wanted 值 → 支持
 *
 * @param cap deviceCapacity.support_ecdh_v2（数组 / 字符串 / 数字 / 缺失均可）
 * @param wanted 期望匹配的场景值（预览=1 / 回放=2）
 * @returns 支持则返回 true
 */ function isEcdhSupported(cap, wanted) {
    var values = normalizeCapArray(cap);
    if (values.length === 0) return false;
    // 0 = 明确不支持标识，一票否决
    if (values.includes(0)) return false;
    return values.includes(wanted);
}

function asyncGeneratorStep$3(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator$3(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep$3(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep$3(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _instanceof(left, right) {
    "@swc/helpers - instanceof";
    if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
        return !!right[Symbol.hasInstance](left);
    } else return left instanceof right;
}
function _ts_generator$3(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
function _type_of(obj) {
    "@swc/helpers - typeof";
    return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
}
/**
 * 接口返回体是否表示成功：
 * - 带 `code`（开放平台 lapp 接口）或 `meta.code`（service 接口）时，以 200 为成功
 * - 两者都没有（services 已处理成列表 / 对象的结果）时视为成功
 */ function _isSuccess(res) {
    var _r_meta;
    if (res === null || (typeof res === "undefined" ? "undefined" : _type_of(res)) !== 'object' || Array.isArray(res)) return true;
    var r = res;
    if (r.code !== undefined) return +r.code === 200;
    if (((_r_meta = r.meta) == null ? void 0 : _r_meta.code) !== undefined) return +r.meta.code === 200;
    return true;
}
/**
 * 主题层调用 services 接口的统一规则：
 * 1. 未初始化 services 时直接返回 `undefined`，不发请求
 * 2. 打印 `[https request] <name>Service()` 日志
 * 3. 请求成功派发 `type: 'http'` 事件（文案 `<I18N>_SUCCESS`），返回体为错误码时派发 `type: 'httpError'`（文案 `<I18N>_FAILED`）；
 *    载荷带 `data`（接口结果）与 `path`（接口路径），事件名为 `EVENTS.http[name]`
 * 4. 请求抛错时派发 `type: 'httpError'`（`data` 为空串），**不向外抛出**，返回 `undefined`
 *
 * @param theme 主题实例
 * @param name 接口名，同时是 `EVENTS.http` 的 key 与 services 的方法名
 * @param path 接口路径，放进事件载荷的 `path`
 * @param i18nKey 文案前缀，成功 / 失败分别拼 `_SUCCESS` / `_FAILED`
 * @param request 实际调用 services 的函数
 * @param isSuccess 自定义成功判定，默认 {@link _isSuccess}（如取流地址以「非空字符串」为成功）
 */ function _request() {
    return _async_to_generator$3(function(theme, name, path, i18nKey, request, isSuccess) {
        var _theme_logger, res, error, _theme_logger1;
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (isSuccess === void 0) isSuccess = _isSuccess;
                    if (!theme.services) return [
                        2,
                        undefined
                    ];
                    (_theme_logger = theme.logger) == null ? void 0 : _theme_logger.log("[https request] " + name + "Service()");
                    _state.label = 1;
                case 1:
                    _state.trys.push([
                        1,
                        3,
                        ,
                        4
                    ]);
                    return [
                        4,
                        request(theme.services)
                    ];
                case 2:
                    res = _state.sent();
                    if (isSuccess(res)) {
                        theme.builderEvent(EVENTS.http[name], 'http', {
                            data: res,
                            path: path
                        }, "" + i18nKey + "_SUCCESS");
                    } else {
                        theme.builderEvent(EVENTS.http[name], 'httpError', {
                            data: res,
                            path: path
                        }, "" + i18nKey + "_FAILED");
                    }
                    return [
                        2,
                        res
                    ];
                case 3:
                    error = _state.sent();
                    (_theme_logger1 = theme.logger) == null ? void 0 : _theme_logger1.error("" + name + " failed:", error);
                    theme.builderEvent(EVENTS.http[name], 'httpError', {
                        data: '',
                        path: path
                    }, "" + i18nKey + "_FAILED");
                    return [
                        2,
                        undefined
                    ];
                case 4:
                    return [
                        2
                    ];
            }
        });
    }).apply(this, arguments);
}
/**
 * 获取 ezopen 私有流的 wss 取流地址 + 能力集接口
 *
 * 9.0.14 (OPOOL-11457) ECDH 全链路加密判定在这里完成，判定结果以 `devecdh` 系统参数追加到取流地址：
 *   1. 用户意愿 `options.useEcdh` 为真值（顶层开关字段，与 wsParams 语义解耦）
 *   2. 设备能力集 `support_ecdh_v2` 包含当前场景对应值（预览=1 / 回放=2）
 *   两者都满足才追加 `devecdh=<场景值>`；对讲(3)/套包(4-6)/UDP(7) 暂不实现。
 *   能力集查询自带缓存，失败降级为空能力集，此时按不支持处理，走非加密链路。
 *
 * 取流地址为非空字符串时派发 `http` 事件，接口返回错误码 / 空串时派发 `httpError`。
 *
 * @returns wss 取流地址；接口返回错误码时为接口原始结果，请求失败为空串；
 *   非 ezopen 地址、未初始化 services 或请求异常时为 undefined
 */ function _getEzopenUrlService(theme, url) {
    return _async_to_generator$3(function() {
        var useEcdh, _ref, streamUrl, capacity, wantedEcdh;
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (!theme.isEzopen) return [
                        2,
                        undefined
                    ];
                    useEcdh = normalizeEcdhIntent(theme.options.useEcdh);
                    return [
                        4,
                        Promise.all([
                            _request(theme, 'getEzopenUrl', API.ezopen, 'GET_EZOPEN_URL', function(services) {
                                return _async_to_generator$3(function() {
                                    return _ts_generator$3(this, function(_state) {
                                        switch(_state.label){
                                            case 0:
                                                return [
                                                    4,
                                                    services.getEzopenUrl(url)
                                                ];
                                            case 1:
                                                return [
                                                    2,
                                                    _state.sent()
                                                ];
                                        }
                                    });
                                })();
                            }, function(res) {
                                return typeof res === 'string' && !!res;
                            }),
                            _getDeviceCapacityService(theme)
                        ])
                    ];
                case 1:
                    _ref = _state.sent(), streamUrl = _ref[0], capacity = _ref[1];
                    // 只有拿到了取流地址（字符串）才追加 devecdh；错误码对象 / 空串 / undefined 原样返回
                    if (!useEcdh || typeof streamUrl !== 'string' || !streamUrl) return [
                        2,
                        streamUrl
                    ];
                    // 场景判定与 services 拼 biz 参数的规则保持一致
                    wantedEcdh = (theme.url || '').includes('.live') ? 1 : 2;
                    if (!isEcdhSupported(capacity == null ? void 0 : capacity.support_ecdh_v2, wantedEcdh)) return [
                        2,
                        streamUrl
                    ];
                    return [
                        2,
                        buildStreamUrl({
                            baseUrl: streamUrl,
                            systemParams: {
                                devecdh: String(wantedEcdh)
                            }
                        })
                    ];
            }
        });
    })();
}
/**
 * 获取设备能力集；能力集支持客户端自动清晰度时，同步刷新清晰度列表 https://open.ys7.com/help/678
 * @since 3.2.0
 */ function _getDeviceCapacityService(theme) {
    return _async_to_generator$3(function() {
        var res;
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getDeviceCapacity', API.getDeviceCapacity, 'GET_CAPACITY', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getDeviceCapacity()
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    res = _state.sent();
                    if (res && theme.videoLevelList.find(function(item) {
                        return item.level === 'auto';
                    })) {
                        theme.emit(EVENTS.setVideoLevelList, theme.videoLevelList);
                    }
                    // 设备能力集变化后同步本地回放码流切换的支持性（theme.deviceCapacity 可能为空）
                    theme.emit(EVENTS.supportLocalRecordStreamType, theme.supportLocalRecordStreamType, theme.currentStreamTypeIn);
                    return [
                        2,
                        res
                    ];
            }
        });
    })();
}
/**
 * 获取设备信息，并同步到设备信息控件 https://open.ys7.com/help/672
 * @since 3.2.0
 */ function _getDeviceInfoService(theme) {
    return _async_to_generator$3(function() {
        var res, _theme_controls_deviceControl_update, _theme_controls_deviceControl, _theme_controls;
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getDeviceInfo', API.getDeviceInfo, 'GET_DEVICE_INFO', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getDeviceInfo()
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    res = _state.sent();
                    if (res) {
                        (_theme_controls = theme.controls) == null ? void 0 : (_theme_controls_deviceControl = _theme_controls.deviceControl) == null ? void 0 : (_theme_controls_deviceControl_update = _theme_controls_deviceControl.update) == null ? void 0 : _theme_controls_deviceControl_update.call(_theme_controls_deviceControl, res.deviceName, res.deviceSerial);
                    }
                    return [
                        2,
                        res
                    ];
            }
        });
    })();
}
/**
 * 获取设备支持清晰度列表，并刷新清晰度列表
 * @since 3.2.0
 */ function _getDeviceSupportQualityService(theme) {
    return _async_to_generator$3(function() {
        var res;
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getDeviceSupportQuality', API.getDeviceSupportQuality, 'GET_DEVICE_SUPPORT_QUALITY', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getDeviceSupportQuality()
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    res = _state.sent();
                    if (res) {
                        theme.emit(EVENTS.setVideoLevelList, theme.videoLevelList);
                    }
                    return [
                        2,
                        res
                    ];
            }
        });
    })();
}
/**
 * 语音广播三个接口（`queryVoiceList` / `sendVoice` / `sendVoiceOnce`）的统一规则，与广播面板内置接口同一通道：
 * 1. 未初始化 services 时直接返回 `undefined`，不发请求
 * 2. 打印 `[https request] <api>Service()` 日志
 * 3. 把结果组装成 `{ api, success, code, msg, data }` 并派发 `EVENTS.control.broadcastApiResult`；
 *    `EVENTS.http` 事件不在这里派发，由 `_themeEventemitter` 监听 `broadcastApiResult` 统一派发（面板路径同样如此，不会重复）
 * 4. 请求抛错时 `success: false`、`data` 为原始错误，**不向外抛出**，返回 `undefined`
 *
 * @param theme 主题实例
 * @param api 接口名，同时是 services 的方法名
 * @param request 实际调用 services 的函数
 */ function _voiceRequest(theme, api, request) {
    return _async_to_generator$3(function() {
        var _theme_logger, res, result, _ref, _body_code, _body_meta, body, error, _theme_logger1;
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (!theme.services) return [
                        2,
                        undefined
                    ];
                    (_theme_logger = theme.logger) == null ? void 0 : _theme_logger.log("[https request] " + api + "Service()");
                    _state.label = 1;
                case 1:
                    _state.trys.push([
                        1,
                        3,
                        ,
                        4
                    ]);
                    return [
                        4,
                        request(theme.services)
                    ];
                case 2:
                    res = _state.sent();
                    body = res !== null && (typeof res === "undefined" ? "undefined" : _type_of(res)) === 'object' ? res : {};
                    result = {
                        api: api,
                        success: _isSuccess(res),
                        code: String((_ref = (_body_code = body.code) != null ? _body_code : (_body_meta = body.meta) == null ? void 0 : _body_meta.code) != null ? _ref : ''),
                        msg: typeof body.msg === 'string' ? body.msg : '',
                        data: res
                    };
                    return [
                        3,
                        4
                    ];
                case 3:
                    error = _state.sent();
                    (_theme_logger1 = theme.logger) == null ? void 0 : _theme_logger1.error("" + api + " failed:", error);
                    res = undefined;
                    result = {
                        api: api,
                        success: false,
                        code: '',
                        msg: _instanceof(error, Error) ? error.message : String(error),
                        data: error
                    };
                    return [
                        3,
                        4
                    ];
                case 4:
                    theme.emit(EVENTS.control.broadcastApiResult, result);
                    return [
                        2,
                        res
                    ];
            }
        });
    })();
}
/**
 * 查询默认语音列表（仅 ezopen 地址） https://open.ys7.com/help/1247
 * @param params 查询参数（voiceName / pageStart / pageSize）
 * @returns `{ data, page }`；非 ezopen 地址、未初始化 services 或请求异常时为 undefined
 * @since 3.2.0
 */ function _queryVoiceListService() {
    return _async_to_generator$3(function(theme, params) {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (params === void 0) params = {};
                    if (!theme.isEzopen) return [
                        2,
                        undefined
                    ];
                    return [
                        4,
                        _voiceRequest(theme, 'queryVoiceList', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.queryVoiceList(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    }).apply(this, arguments);
}
/**
 * 临时语音下发（一次性自定义语音下发到设备，不保存到语音列表；仅 ezopen 地址） https://open.ys7.com/help/1252
 * @param voiceFile 语音文件，支持wav、mp3、aac格式，最大20M，最长60s
 * @param channelNo 通道号，默认使用播放地址里的通道号（可选）
 * @returns 接口结果 `{ code, msg }`；非 ezopen 地址、未初始化 services 或请求异常时为 undefined
 * @since 3.2.0
 */ function _sendVoiceOnceService(theme, voiceFile, channelNo) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (!theme.isEzopen) return [
                        2,
                        undefined
                    ];
                    return [
                        4,
                        _voiceRequest(theme, 'sendVoiceOnce', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.sendVoiceOnce(voiceFile, channelNo)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 语音文件下发（指定设备播放已上传的语音文件；仅 ezopen 地址） https://open.ys7.com/help/1253
 * @param fileUrl 下载音频文件的url（从查询接口返回的url）
 * @param channelNo 通道号，默认使用播放地址里的通道号（可选）
 * @returns 接口结果 `{ code, msg }`；非 ezopen 地址、未初始化 services 或请求异常时为 undefined
 * @since 3.2.0
 */ function _sendVoiceService(theme, fileUrl, channelNo) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (!theme.isEzopen) return [
                        2,
                        undefined
                    ];
                    return [
                        4,
                        _voiceRequest(theme, 'sendVoice', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.sendVoice(fileUrl, channelNo)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
// 以下接口为 services 的直接映射，无额外逻辑
/**
 * 镜像翻转（需要设备支持） https://open.ys7.com/help/681
 * @param command 镜像方向：0-上下, 1-左右, 2-中心
 * @since 3.2.0
 */ function _postDevicePtzMirrorService(theme, command) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'postDevicePtzMirror', API.ptzMirror, 'PTZ_MIRROR', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.postDevicePtzMirror(command)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 按月查询录像日历（本地存储、云存储和云录制）
 * - 本地存储 / 云存储 https://open.ys7.com/help/4329
 * - 云录制 https://open.ys7.com/help/2042
 * @param recType 录像类型 -1 云录制 1-云存储，2-本地录像，3-关联录像
 * @param month 查询的月份，格式 yyyy-MM
 * @param spaceId 云录制空间的 spaceId，仅云录制需要
 * @since 3.2.0
 */ function _getRecordMonthService(theme, recType, month, spaceId) {
    return _async_to_generator$3(function() {
        var path;
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    path = recType === -1 ? API.getCloudRecordMonth : API.getSdkCloudMonth;
                    return [
                        4,
                        _request(theme, 'getRecordMonth', path, 'GET_RECORD_MONTH', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getRecordMonth(recType, month, spaceId)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 获取 appKey（用于上报）
 * @since 3.2.0
 */ function _getAppKeyService(theme) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getAppKey', API.getAppKey, 'GET_APP_KEY', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getAppKey()
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 获取设备的通道信息 https://open.ys7.com/help/1478
 * @since 3.2.0
 */ function _getDeviceListService(theme) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getDeviceList', API.getDeviceList, 'GET_DEVICE_LIST', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getDeviceList()
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 设置设备视频质量（清晰度） https://open.ys7.com/help/2286
 * @param videoLevel 清晰度等级 0-流畅 1-均衡 2-高清 3-超清 4-极清 5-3K 6-4K
 * @param clientLid 直播取流会话标识（无缝切换用）
 * @param prevVideoLevel 切换前清晰度，用于计算 adaptive 方向
 * @since 3.2.0
 */ function _setVideoLevelService(theme, videoLevel, clientLid, prevVideoLevel) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'setVideoLevel', API.setVideoLevel, 'SET_VIDEO_LEVEL', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.setVideoLevel(videoLevel, clientLid, prevVideoLevel)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 查询设备云存储信息 https://open.ys7.com/help/1404
 * @since 3.2.0
 */ function _getCloudInfoService(theme) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getCloudInfo', API.getCloudInfo, 'GET_CLOUD_INFO', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getCloudInfo()
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 获取云录制截图上传地址
 * @param fileName 截图文件名
 * @since 3.2.0
 */ function _getCloudUploadUrlService(theme, fileName) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getCloudUploadUrl', API.getCloudUploadUrl, 'GET_CLOUD_UPLOAD_URL', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getCloudUploadUrl(fileName)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 获取取流备用地址
 * @since 3.2.0
 */ function _getStreamAddressListService(theme) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getStreamAddressList', API.getStreamAddressList, 'GET_STREAM_ADDRESS_LIST', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getStreamAddressList()
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 获取云录制回放片段 https://open.ys7.com/help/2043
 * @since 3.2.0
 */ function _getCloudRecordTimesService(theme, params) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getCloudRecordTimes', API.getCloudRecordTimes, 'GET_REC_TIMES', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getCloudRecordTimes(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 获取云存储回放片段 https://open.ys7.com/help/1422
 * @since 3.2.0
 */ function _getCloudTimesService(theme, params) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getCloudTimes', API.getCloudTimes, 'GET_REC_TIMES', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getCloudTimes(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 获取本地回放片段 https://open.ys7.com/help/3922
 * @since 3.2.0
 */ function _getLocalRecTimesService(theme, params) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getLocalRecTimes', API.getLocalRecTimes, 'GET_REC_TIMES', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getLocalRecTimes(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 按设备获取告警消息列表（接口非 200 时 services 会抛错，这里按 httpError 事件处理） https://open.ys7.com/help/987
 * @since 3.2.0
 */ function _getAlarmListService() {
    return _async_to_generator$3(function(theme, params) {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (params === void 0) params = {};
                    return [
                        4,
                        _request(theme, 'getAlarmList', API.getAlarmList, 'GET_ALARM_LIST', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getAlarmList(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    }).apply(this, arguments);
}
/**
 * 即时云抓拍 https://open.ys7.com/help/5235
 * @since 3.2.0
 */ function _captureSaveService(theme, params) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'captureSave', API.captureSave, 'CAPTURE_SAVE', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.captureSave(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 创建抓图任务（批量 / 定时抓拍计划） https://open.ys7.com/help/1390
 * @since 3.2.0
 */ function _createCaptureTaskService(theme, params) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'createCaptureTask', API.createCaptureTask, 'CREATE_CAPTURE_TASK', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.createCaptureTask(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 查询存储空间列表 https://open.ys7.com/help/5230
 * @since 3.2.0
 */ function _getSpaceListService() {
    return _async_to_generator$3(function(theme, params) {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (params === void 0) params = {};
                    return [
                        4,
                        _request(theme, 'getSpaceList', API.getSpaceList, 'GET_SPACE_LIST', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getSpaceList(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    }).apply(this, arguments);
}
/**
 * 获取播放地址（默认标准流 LL-HLS），不传的参数默认取自当前播放地址 https://open.ys7.com/help/1414
 * @param params 请求参数，见 {@link EzvizFetchAddressParams}
 * @since 3.2.0
 */ function _getAddressService() {
    return _async_to_generator$3(function(theme, params) {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (params === void 0) params = {};
                    return [
                        4,
                        _request(theme, 'getAddress', API.getAddress, 'GET_ADDRESS', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getAddress(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    }).apply(this, arguments);
}
/**
 * 获取 CDN 加速直播地址（有效期为当天）
 * @param params 请求参数，见 {@link EzvizFetchCDNAddressParams}
 * @since 3.2.0
 */ function _getCDNLiveAddressService(theme, params) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getCDNLiveAddress', API.getCDNLiveAddress, 'GET_CDN_ADDRESS', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getCDNLiveAddress(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 获取 CDN 加速回放地址（有效期为当天）
 * @param params 请求参数，见 {@link EzvizFetchCDNRecordAddressParams}
 * @since 3.2.0
 */ function _getCDNRecordAddressService(theme, params) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getCDNRecordAddress', API.getCDNRecordAddress, 'GET_CDN_ADDRESS', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getCDNRecordAddress(params)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}
/**
 * 查询直播间断流信息（仅萤石直播间地址）
 * @param streamId 直播间流 ID（播放地址里的 `sid`）
 * @since 3.2.0
 */ function _getStreamInterruptInfoService(theme, streamId) {
    return _async_to_generator$3(function() {
        return _ts_generator$3(this, function(_state) {
            switch(_state.label){
                case 0:
                    return [
                        4,
                        _request(theme, 'getStreamInterruptInfo', API.getStreamInterruptInfo, 'GET_STREAM_INTERRUPT_INFO', function(services) {
                            return _async_to_generator$3(function() {
                                return _ts_generator$3(this, function(_state) {
                                    switch(_state.label){
                                        case 0:
                                            return [
                                                4,
                                                services.getStreamInterruptInfo(streamId)
                                            ];
                                        case 1:
                                            return [
                                                2,
                                                _state.sent()
                                            ];
                                    }
                                });
                            })();
                        })
                    ];
                case 1:
                    return [
                        2,
                        _state.sent()
                    ];
            }
        });
    })();
}

/**
 * 云抓拍相关 API 编排（迁移自 ezuikit-js `ezopen/api/_cloudCapture.ts`，原 @since 9.0.9）
 *
 * - 即时云抓拍:POST /api/service/open/capture/device/capture(服务端字段 resultSpaceId)
 * - 创建抓拍计划:POST /api/service/cloudrecord/pic/capture/task(服务端字段 resultSpaceId)
 * - 空间列表查询:GET /api/service/open/storage/engine/space/listById
 *
 * 对外统一以 `spaceId` 表达"萤石云存储空间 id"概念,与云录制的 `spaceId` 共用同一个实例字段
 * （`theme.spaceId`，即 `options.spaceId`）；到 services 层时再映射成服务端协议字段 resultSpaceId。
 *
 * 接口请求走 `theme.xxxService()`：请求结果统一派发 `EVENTS.http.*` 事件，请求异常时返回 undefined（不抛错）。
 *
 * @since 3.2.0
 */ function asyncGeneratorStep$2(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator$2(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep$2(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep$2(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _extends$1() {
    _extends$1 = Object.assign || function assign(target) {
        for(var i = 1; i < arguments.length; i++){
            var source = arguments[i];
            for(var key in source)if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
        }
        return target;
    };
    return _extends$1.apply(this, arguments);
}
function _object_without_properties_loose$1(source, excluded) {
    if (source == null) return {};
    var target = {}, sourceKeys = Object.getOwnPropertyNames(source), key, i;
    for(i = 0; i < sourceKeys.length; i++){
        key = sourceKeys[i];
        if (excluded.indexOf(key) >= 0) continue;
        if (!Object.prototype.propertyIsEnumerable.call(source, key)) continue;
        target[key] = source[key];
    }
    return target;
}
function _ts_generator$2(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
/**
 * 解析 spaceId,优先级:调用时传入 > 实例(theme.spaceId,与云录制共用)。
 * @returns spaceId 或 undefined(两者都没有)
 */ function resolveSpaceId(theme, options) {
    var _ref;
    return (_ref = options == null ? void 0 : options.spaceId) != null ? _ref : theme.spaceId;
}
function isEmptySpaceId(spaceId) {
    return typeof spaceId === 'undefined' || spaceId === '';
}
/** 把接口返回体转换成统一返回结构；请求异常（res 为 undefined）时使用 i18n 兜底文案 */ function toResult(theme, res, failedI18nKey, pick) {
    if (pick === void 0) pick = function pick(data) {
        return data;
    };
    var _ref;
    var _res_meta, _res_meta1, _res_meta2;
    if (res && +((_res_meta = res.meta) == null ? void 0 : _res_meta.code) === 200) {
        return {
            code: 0,
            data: pick(res.data)
        };
    }
    return {
        code: (_ref = res == null ? void 0 : (_res_meta1 = res.meta) == null ? void 0 : _res_meta1.code) != null ? _ref : -1,
        msg: (res == null ? void 0 : (_res_meta2 = res.meta) == null ? void 0 : _res_meta2.message) || theme.t(failedI18nKey)
    };
}
/**
 * 即时云抓拍(设备抓拍图片,支持生命周期)
 * @param theme 主题实例
 * @param options 抓拍参数
 * @returns data 含图片链接 picUrl、文件节点 fileNodeId
 */ function _captureCamera() {
    return _async_to_generator$2(function(theme, options) {
        var _options_quality, spaceId, _theme_logger_warn, _theme_logger, msg, res;
        return _ts_generator$2(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (options === void 0) options = {};
                    spaceId = resolveSpaceId(theme, options);
                    if (isEmptySpaceId(spaceId)) {
                        msg = 'spaceId is required for captureCamera';
                        (_theme_logger = theme.logger) == null ? void 0 : (_theme_logger_warn = _theme_logger.warn) == null ? void 0 : _theme_logger_warn.call(_theme_logger, msg);
                        return [
                            2,
                            {
                                code: -1,
                                msg: msg
                            }
                        ];
                    }
                    return [
                        4,
                        theme.captureSaveService({
                            resultSpaceId: spaceId,
                            quality: (_options_quality = options.quality) != null ? _options_quality : theme.options.quality,
                            channelNo: options.channelNo
                        })
                    ];
                case 1:
                    res = _state.sent();
                    return [
                        2,
                        toResult(theme, res, 'CAPTURE_SAVE_FAILED')
                    ];
            }
        });
    }).apply(this, arguments);
}
/**
 * 创建抓拍计划任务(批量/定时)
 * @param theme 主题实例
 * @param options 抓拍计划参数
 */ function _createCaptureTask(theme, options) {
    return _async_to_generator$2(function() {
        var spaceId, _theme_logger_warn, _theme_logger, msg, _theme_logger_warn1, _theme_logger1, msg1, _theme_logger_warn2, _theme_logger2, msg2, missing, _theme_logger_warn3, _theme_logger3, msg3, rest, res;
        return _ts_generator$2(this, function(_state) {
            switch(_state.label){
                case 0:
                    spaceId = resolveSpaceId(theme, options);
                    if (isEmptySpaceId(spaceId)) {
                        msg = 'spaceId is required for createCaptureTask';
                        (_theme_logger = theme.logger) == null ? void 0 : (_theme_logger_warn = _theme_logger.warn) == null ? void 0 : _theme_logger_warn.call(_theme_logger, msg);
                        return [
                            2,
                            {
                                code: -1,
                                msg: msg
                            }
                        ];
                    }
                    if (![
                        1,
                        2
                    ].includes(options == null ? void 0 : options.captureType)) {
                        msg1 = 'captureType must be 1 or 2';
                        (_theme_logger1 = theme.logger) == null ? void 0 : (_theme_logger_warn1 = _theme_logger1.warn) == null ? void 0 : _theme_logger_warn1.call(_theme_logger1, msg1);
                        return [
                            2,
                            {
                                code: -1,
                                msg: msg1
                            }
                        ];
                    }
                    // 必填校验:captureType=1 需 timingPoints;captureType=2 需 startTime/endTime/captureInterval
                    if (options.captureType === 1) {
                        if (!options.timingPoints) {
                            msg2 = 'timingPoints required when captureType=1';
                            (_theme_logger2 = theme.logger) == null ? void 0 : (_theme_logger_warn2 = _theme_logger2.warn) == null ? void 0 : _theme_logger_warn2.call(_theme_logger2, msg2);
                            return [
                                2,
                                {
                                    code: -1,
                                    msg: msg2
                                }
                            ];
                        }
                    } else {
                        missing = [];
                        if (!options.startTime) missing.push('startTime');
                        if (!options.endTime) missing.push('endTime');
                        if (typeof options.captureInterval !== 'number') missing.push('captureInterval');
                        if (missing.length) {
                            msg3 = "" + missing.join('/') + " required when captureType=2";
                            (_theme_logger3 = theme.logger) == null ? void 0 : (_theme_logger_warn3 = _theme_logger3.warn) == null ? void 0 : _theme_logger_warn3.call(_theme_logger3, msg3);
                            return [
                                2,
                                {
                                    code: -1,
                                    msg: msg3
                                }
                            ];
                        }
                    }
                    // 透传时把 spaceId 映射到服务端协议字段 resultSpaceId
                    options.spaceId, rest = _object_without_properties_loose$1(options, [
                        "spaceId"
                    ]);
                    return [
                        4,
                        theme.createCaptureTaskService(_extends$1({}, rest, {
                            resultSpaceId: spaceId
                        }))
                    ];
                case 1:
                    res = _state.sent();
                    return [
                        2,
                        toResult(theme, res, 'CREATE_CAPTURE_TASK_FAILED')
                    ];
            }
        });
    })();
}
/**
 * 查询存储空间列表(默认查询云抓拍 cloudCapture 空间),用于获取 spaceId
 * @param theme 主题实例
 * @param options 查询参数
 * @returns data 含空间列表 result、翻页信息
 */ function _getSpaceList() {
    return _async_to_generator$2(function(theme, options) {
        var res;
        return _ts_generator$2(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (options === void 0) options = {};
                    return [
                        4,
                        theme.getSpaceListService(options)
                    ];
                case 1:
                    res = _state.sent();
                    return [
                        2,
                        toResult(theme, res, 'GET_SPACE_LIST_FAILED', function(data) {
                            if (data === void 0) data = {};
                            return {
                                result: Array.isArray(data.result) ? data.result : [],
                                lastId: data.lastId,
                                pageSize: data.pageSize,
                                hasNext: data.hasNext
                            };
                        })
                    ];
            }
        });
    }).apply(this, arguments);
}

function asyncGeneratorStep$1(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator$1(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep$1(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep$1(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _ts_generator$1(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
/**
 * 解析目标档位
 *
 * `'pp'`（性能优先）取列表首项、`'qp'`（画质优先）取列表末项，其余按 `level` 精确匹配。
 * 不限定内置取值（`0`~`6` / `255`）—— 自定义清晰度列表里可能是任意值（含负数），
 * 能否使用最终以「能否在列表里命中且带 `streamTypeIn`」为准。
 */ function _resolveVideoLevelItem(list, videoLevel) {
    // FIXME: 按列表顺序判断并不准确，仅作为约定（与 SDK 侧 `_applyVideoLevel` 保持一致）
    if (videoLevel === 'pp') return list[0];
    if (videoLevel === 'qp') return list[list.length - 1];
    // `level` 可能是 number 也可能是 string，统一转字符串比较
    return list.find(function(item) {
        return item.level + '' === videoLevel;
    });
}
/**
 * 设置设备清晰度（主题侧统一实现）
 *
 * 由清晰度控件（`EVENTS.control.definitionChange`）和 SDK（`_changeVideoLevel`）共用：
 * 把业务/控件传入的「档位」解析成设备列表里的真实档位，再下发 `setVideoLevel` 接口。
 * **不负责重新取流** —— 直播/回放的无缝切档由服务端在同一条流上完成；
 * 需要断流重连的路径由调用方（SDK `_changeVideoLevel`）自己处理。
 *
 * 支持的入参：
 * - `0`~`6`：固定清晰度，按 `videoLevelList` 里的 `level` 精确匹配；
 * - `255`：设备侧自适应清晰度，同样要求列表中存在 `level === '255'` 的项；
 * - `pp` / `qp`：性能优先 / 画质优先，取列表首项 / 末项（约定，并非真实的性能、画质评估）；
 * - `auto`：客户端自适应（客户端检测到卡顿时自行切档），仅当列表显式声明了 `level === 'auto'` 时可用；
 * - 自定义列表里的任意取值（含负数），能命中即可。
 *
 * @param theme 主题实例
 * @param videoLevel 目标档位，允许传 number（内部归一化成字符串后再比较） [0, 6]  pp qp
 * @param options 见 {@link SetVideoLevelOptions}
 * @returns 见 {@link SetVideoLevelResult}
 */ function _setVideoLevel() {
    return _async_to_generator$1(function(theme, videoLevel, options) {
        var _options_prevVideoLevel, _options_clientLid, _theme_currentVideoLevel, level, list, videoLevelItem, prevVideoLevel, clientLid, autoItem, setLevel, timer, timeout, result;
        return _ts_generator$1(this, function(_state) {
            switch(_state.label){
                case 0:
                    if (options === void 0) options = {};
                    // 归一化成字符串：入参可能是 number（如 2）或 string（如 '2'、'pp'），
                    // 下面统一按字符串比较，避免 number / string 混用时的隐式转换
                    level = '' + videoLevel;
                    list = theme.videoLevelList || [];
                    // 解析出真实档位；解析不到直接返回 -2
                    videoLevelItem = _resolveVideoLevelItem(list, level);
                    if (!videoLevelItem) {
                        theme.logger.warn("video level(" + level + ") does not exist!");
                        return [
                            2,
                            {
                                code: -2,
                                data: level
                            }
                        ];
                    }
                    if ((videoLevelItem == null ? void 0 : videoLevelItem.type) === 'compatible' || videoLevelItem.level < 0) {
                        theme.emit == null ? void 0 : theme.emit.call(theme, Theme.EVENTS.currentVideoLevel, videoLevelItem, videoLevel);
                        return [
                            2,
                            {
                                code: 1,
                                data: level
                            }
                        ];
                    }
                    // 必须在广播 currentVideoLevel（下面按新档位 emit）之前取到切换前档位
                    prevVideoLevel = (_options_prevVideoLevel = options.prevVideoLevel) != null ? _options_prevVideoLevel : (_theme_currentVideoLevel = theme.currentVideoLevel) == null ? void 0 : _theme_currentVideoLevel.level;
                    clientLid = (_options_clientLid = options.clientLid) != null ? _options_clientLid : theme._sessionId;
                    // auto 只切客户端开关，不下发指令（与 SDK 侧 `_changeVideoLevel` / `_applyVideoLevel` 一致）；
                    // 且要求列表里显式声明了 auto 档位 —— 不是所有设备都能做客户端自适应，没声明按「不存在」处理
                    if (level === 'auto') {
                        autoItem = list.find(function(item) {
                            return item.level === 'auto';
                        });
                        if (autoItem) {
                            theme.autoVideoLevel = true;
                            // 第二个参数传切换前的档位：auto 本身没有具体 level，
                            // 控件（Definition）据此渲染成「自动(当前档位名)」
                            theme.emit == null ? void 0 : theme.emit.call(theme, Theme.EVENTS.currentVideoLevel, 'auto', prevVideoLevel);
                            return [
                                2,
                                {
                                    code: 1,
                                    data: level
                                }
                            ];
                        }
                        theme.logger.warn("video level(" + level + ") does not exist!");
                        return [
                            2,
                            {
                                code: -2,
                                data: level
                            }
                        ];
                    }
                    // `streamTypeIn` 为 1（主码流）/ 2（子码流）才说明命中了一个可用档位：
                    // 未上报 `streamTypeIn` 的档位（服务端未同步清晰度信息时的兜底项）无法判断主子码流，按「不存在」处理
                    if (!(videoLevelItem == null ? void 0 : videoLevelItem.streamTypeIn)) {
                        theme.logger.warn("video level(" + level + ") does not exist!");
                        return [
                            2,
                            {
                                code: -2,
                                data: level
                            }
                        ];
                    }
                    // 先广播再请求（乐观更新）：控件标签立即响应，不必等接口返回。
                    // 请求失败也不回滚 —— 沿用「切档指令不参与成功判定」的既有行为；
                    // 需要回滚的调用方（SDK 无缝切换）自己按 `response` 判定后再发一次 currentVideoLevel
                    theme.emit == null ? void 0 : theme.emit.call(theme, Theme.EVENTS.currentVideoLevel, videoLevelItem, videoLevelItem.level);
                    // setVideoLevelService 内部已统一派发 EVENTS.http.setVideoLevel；
                    // 只有「services 未初始化」或「请求抛错」时才返回 undefined，
                    // 接口返回业务错误码拿到的是响应对象：这里不做判定，随 `response` 一并交给调用方
                    setLevel = theme.setVideoLevelService(videoLevelItem.level, clientLid, prevVideoLevel).then(function(result) {
                        if (result === undefined) {
                            var _theme_logger_warn, _theme_logger;
                            (_theme_logger = theme.logger) == null ? void 0 : (_theme_logger_warn = _theme_logger.warn) == null ? void 0 : _theme_logger_warn.call(_theme_logger, 'setVideoLevelService failed', level);
                            return {
                                code: -1,
                                data: level,
                                item: videoLevelItem,
                                response: undefined
                            };
                        }
                        return {
                            code: 0,
                            data: level,
                            item: videoLevelItem,
                            response: result
                        };
                    });
                    // 接口走 fetch，本身没有超时机制：请求悬挂时调用方（控件 / SDK）会一直等下去，这里兜 5s。
                    // 注意超时只让本次调用返回 -1，不会取消底层请求
                    timer = null;
                    timeout = new Promise(function(resolve) {
                        timer = setTimeout(function() {
                            var _theme_logger_warn, _theme_logger;
                            (_theme_logger = theme.logger) == null ? void 0 : (_theme_logger_warn = _theme_logger.warn) == null ? void 0 : _theme_logger_warn.call(_theme_logger, 'setVideoLevelService timeout ', level);
                            resolve({
                                code: -1,
                                data: level,
                                item: videoLevelItem,
                                response: undefined
                            });
                        }, 5000);
                    });
                    return [
                        4,
                        Promise.race([
                            setLevel,
                            timeout
                        ])
                    ];
                case 1:
                    result = _state.sent();
                    if (timer) clearTimeout(timer);
                    return [
                        2,
                        result
                    ];
            }
        });
    }).apply(this, arguments);
}

function _array_like_to_array(arr, len) {
    if (len == null || len > arr.length) len = arr.length;
    for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
    return arr2;
}
function asyncGeneratorStep(gen, resolve, reject, _next, _throw, key, arg) {
    try {
        var info = gen[key](arg);
        var value = info.value;
    } catch (error) {
        reject(error);
        return;
    }
    if (info.done) resolve(value);
    else Promise.resolve(value).then(_next, _throw);
}
function _async_to_generator(fn) {
    return function() {
        var self = this, args = arguments;
        return new Promise(function(resolve, reject) {
            var gen = fn.apply(self, args);
            function _next(value) {
                asyncGeneratorStep(gen, resolve, reject, _next, _throw, "next", value);
            }
            function _throw(err) {
                asyncGeneratorStep(gen, resolve, reject, _next, _throw, "throw", err);
            }
            _next(undefined);
        });
    };
}
function _defineProperties(target, props) {
    for(var i = 0; i < props.length; i++){
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor) descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}
function _create_class(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties(Constructor.prototype, protoProps);
    return Constructor;
}
function _create_for_of_iterator_helper_loose(o, allowArrayLike) {
    var it = typeof Symbol !== "undefined" && o[Symbol.iterator] || o["@@iterator"];
    if (it) return (it = it.call(o)).next.bind(it);
    if (Array.isArray(o) || (it = _unsupported_iterable_to_array(o)) || allowArrayLike) {
        if (it) o = it;
        var i = 0;
        return function() {
            if (i >= o.length) return {
                done: true
            };
            return {
                done: false,
                value: o[i++]
            };
        };
    }
    throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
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
function _inherits(subClass, superClass) {
    if (typeof superClass !== "function" && superClass !== null) {
        throw new TypeError("Super expression must either be null or a function");
    }
    subClass.prototype = Object.create(superClass && superClass.prototype, {
        constructor: {
            value: subClass,
            writable: true,
            configurable: true
        }
    });
    if (superClass) _set_prototype_of(subClass, superClass);
}
function _object_without_properties_loose(source, excluded) {
    if (source == null) return {};
    var target = {}, sourceKeys = Object.getOwnPropertyNames(source), key, i;
    for(i = 0; i < sourceKeys.length; i++){
        key = sourceKeys[i];
        if (excluded.indexOf(key) >= 0) continue;
        if (!Object.prototype.propertyIsEnumerable.call(source, key)) continue;
        target[key] = source[key];
    }
    return target;
}
function _set_prototype_of(o, p) {
    _set_prototype_of = Object.setPrototypeOf || function setPrototypeOf(o, p) {
        o.__proto__ = p;
        return o;
    };
    return _set_prototype_of(o, p);
}
function _ts_generator(thisArg, body) {
    var f, y, t, _ = {
        label: 0,
        sent: function() {
            if (t[0] & 1) throw t[1];
            return t[1];
        },
        trys: [],
        ops: []
    }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
    return d(g, "next", {
        value: verb(0)
    }), d(g, "throw", {
        value: verb(1)
    }), d(g, "return", {
        value: verb(2)
    }), typeof Symbol === "function" && d(g, Symbol.iterator, {
        value: function() {
            return this;
        }
    }), g;
    function verb(n) {
        return function(v) {
            return step([
                n,
                v
            ]);
        };
    }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while(g && (g = 0, op[0] && (_ = 0)), _)try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [
                op[0] & 2,
                t.value
            ];
            switch(op[0]){
                case 0:
                case 1:
                    t = op;
                    break;
                case 4:
                    _.label++;
                    return {
                        value: op[1],
                        done: false
                    };
                case 5:
                    _.label++;
                    y = op[1];
                    op = [
                        0
                    ];
                    continue;
                case 7:
                    op = _.ops.pop();
                    _.trys.pop();
                    continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                        _ = 0;
                        continue;
                    }
                    if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                        _.label = op[1];
                        break;
                    }
                    if (op[0] === 6 && _.label < t[1]) {
                        _.label = t[1];
                        t = op;
                        break;
                    }
                    if (t && _.label < t[2]) {
                        _.label = t[2];
                        _.ops.push(op);
                        break;
                    }
                    if (t[2]) _.ops.pop();
                    _.trys.pop();
                    continue;
            }
            op = body.call(thisArg, _);
        } catch (e) {
            op = [
                6,
                e
            ];
            y = 0;
        } finally{
            f = t = 0;
        }
        if (op[0] & 5) throw op[1];
        return {
            value: op[0] ? op[1] : void 0,
            done: true
        };
    }
}
function _unsupported_iterable_to_array(o, minLen) {
    if (!o) return;
    if (typeof o === "string") return _array_like_to_array(o, minLen);
    var n = Object.prototype.toString.call(o).slice(8, -1);
    if (n === "Object" && o.constructor) n = o.constructor.name;
    if (n === "Map" || n === "Set") return Array.from(n);
    if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array(o, minLen);
}
/**
 * 语言包缺 key 时的兜底文案 key
 *
 * 语言包 key 与常量名统一为 `UNKNOWN_ISSUE`。
 */ var UNKNOWN_ISSUE_KEY = 'UNKNOWN_ISSUE';
var THEME_DEFAULT_OPTIONS = {
    dblClickFullscreen: true,
    language: 'zh',
    autoPlay: true,
    scaleMode: THEME_SCALE_MODE_TYPE.full,
    loggerOptions: {
        level: 'INFO',
        showTime: true
    },
    env: {
        domain: 'https://open.ys7.com'
    },
    isEzviz: true,
    sdkType: 'base',
    /** 移动端竖屏, 全屏情况下不展示扩张，放置在 footer 中 */ mobileExtendOptions: {
        controls: MOBILE_EXTENDS
    }
};
/**
 * 播放器主题
 * @class Theme
 * @category Theme
 * @remarks
 * 萤石播放器主题，主要用于播放器的 UI 展示和交互，支持 flv, hls, mp4, ezopen 等流类型。
 * 提供了丰富的控件和配置选项，支持多语言和自定义样式。
 *
 * @example
 * ```ts
 * // import css file
 * import "@ezuikit/player-theme/dist/style.js"
 * import Theme from '@ezuikit/player-theme';
 *
 * // class Player extends Theme {}
 *
 * const theme = new Theme({
 *  container: () => document.querySelector('.player'),
 *  type: 'flv',
 * });
 * ```
 *
 * ```html
 * <!-- html script, static in `@ezuikit/player-theme/dist` -->
 * <link rel="stylesheet" href="./assets/@ezuikit/player-theme/dist/style.css" />
 * <script src="./assets/@ezuikit/player-theme/dist/index.umd.js"></script>
 * <script>
 *  const theme = new Theme({
 *      container: () => document.querySelector('.player'),
 *      type: 'flv',
 *  });
 * </script>
 * ```
 */ var Theme = /*#__PURE__*/ function(EventEmitter) {
    _inherits(Theme, EventEmitter);
    function Theme(options) {
        var _this;
        var _ref, _ref1, _ref2, _ref3, _ref4, _ref5;
        var _this_options_volumeOptions, _this_options_volumeOptions1, _this_options_speedOptions, _this_urlInfo_searchParams, _this_urlInfo, _this_options, _this_options1;
        _this = EventEmitter.call(this) || this, /** 播放器配置项 */ _this.options = THEME_DEFAULT_OPTIONS, _this.staticPath = '', /** 所有控件列表, 所有控件名称规则（`${iconId}Control`）， 如音量控件 this.controls["volumeControl"]  @since 0.0.1 */ _this.controls = {}, /**
   * @since 0.0.1
   * @private
   */ _this._seekDate = null, /**
   * 更多控件（header more）
   * @since 0.0.1
   * @private
   */ _this._headerMoreControl = null, /**
   * 更多控件（footer more）
   * @since 0.0.1
   * @private
   */ _this._footerMoreControl = null, /** 头部控件 @since 0.0.1 @private */ _this._header = null, /** 低部控件 @since 0.0.1 @private */ _this._footer = null, /** 回放底部时间轴 @since 0.0.1 @private */ _this._recFooter = null, /**
   * 移动端扩展容器, 扩展的控件渲染在指定容器以外， 仅只用端适用， 为了可以放置大的控件和方便开发接入
   * @private
   */ _this._mobileExtend = null, /**  @since 0.0.1 @private */ _this._interactiveResult = null, /**  @since 0.0.1 @private */ _this._themeData = null, _this._fullscreen = null, _this.zoomUtil = null, /** 清除屏幕旋转 */ _this._cleanupOrientation = null, /**  resizeObserver 监听销毁 */ _this._cleanUpResizeObserver = null, /** 容器的宽 */ _this._width = 0, /** 容器的高 */ _this._height = 0, /** 当前容器的全屏状态  true: 全屏， false: 非全屏 */ _this._isCurrentFullscreen = false, /** 屏幕旋转角度 0 ｜ 90 ｜ 180 ｜ 270 */ _this._orientationAngle = 0, _this._url = '', /** 是否播放中 @private */ _this._playing = false, /** @private 加载中 */ _this._loading = false, /** 音量 */ _this._volume = 0, /** 静音 */ _this._muted = false, /** 正在兜底的原始 scope，非 null 表示处于兜底取值中（用于避免 customizeMissing 无限递归） */ _this._missingScope = null, /** 电子放大倍数 @private */ _this._zoom = 1, /** 放大中  true: 可缩放状态，false: 禁止缩放状态(不能缩放) @private */ _this._zooming = false, /** 录制中 @private */ _this._recording = false, /** 对讲中 @private */ _this._talking = false, /** 倍速 @private */ _this._speed = 1, /** 自定清晰度 @private */ _this._videoLevelAuto = false, /**
   * 当前清晰度
   */ _this._currentVideoLevel = null, _this._sessionId = uuid(), /** 回放片段列表 */ _this.recordList = [], /**
   * 播放区间（片段分享），null 表示不约束。
   * 由 SDK 层在初始化时通过 props 下发，主题层据此决定日历/回放类型按钮
   * 是否渲染、片段进度条是否渲染。区间没有运行时变更入口。
   */ _this.playbackRange = null, /** 窗口尺寸变化时，设置窗口超出隐藏，防止出现滚动条 */ _this._resizeOverflowTimer = null, // /**
        //  * 记录回放的月份
        //  *
        //  * key: {序列号}_{通道号}_{rec | cloud | cloudRecord}   比如：BC7799091_1_rec  BC7799091_1_cloud BC7799091_1_cloudRecord
        //  *
        //  * value: 月份列表  比如 ["2025-12-01", "2025-12-02"]
        //  * @private
        //  */
        // _recMonthObj: Record<string, string[]> = {};
        /**
   * 录像回放的月份列表 @private
   */ _this.recMonth = [], /** 清理 header/footer 动画 定时器 @private */ _this._onPauseTimingFunc = null, /**
   * 首帧同步 Live/RecDropdown 激活态的监听器引用。
   * 每次 `_renderTheme` 重新绑定前需先移除旧引用，避免 changeTheme 累积监听。
   * @private
   */ _this._onFirstFrameSync = null, /**
   * 模板请求（getDetail）的中止控制器。
   * 重新渲染或销毁时中止在途请求，避免请求返回后在已销毁/已切换的 theme 上继续操作。
   * @private
   */ _this._templateAbortController = null, /** 销毁标识  @readonly */ _this.destroyed = false, _this.scaleMode = 0, _this._videoInfo = {}, _this.services = null;
        _this._initOptions(options);
        if (_this.options.type === 'ezopen') {
            var _this_urlInfo_searchParams1, _this_urlInfo1, _this_urlInfo2;
            if ((_this_urlInfo1 = _this.urlInfo) == null ? void 0 : (_this_urlInfo_searchParams1 = _this_urlInfo1.searchParams) == null ? void 0 : _this_urlInfo_searchParams1.spaceId) {
                var _this_urlInfo_searchParams2, _this_urlInfo3;
                _this.options.spaceId = (_this_urlInfo3 = _this.urlInfo) == null ? void 0 : (_this_urlInfo_searchParams2 = _this_urlInfo3.searchParams) == null ? void 0 : _this_urlInfo_searchParams2.spaceId;
            }
            if (((_this_urlInfo2 = _this.urlInfo) == null ? void 0 : _this_urlInfo2.type) === 'rec') {
                var _this_urlInfo_searchParams3, _this_urlInfo4, _this_urlInfo_searchParams4, _this_urlInfo5;
                _this._seekDate = ((_this_urlInfo4 = _this.urlInfo) == null ? void 0 : (_this_urlInfo_searchParams3 = _this_urlInfo4.searchParams) == null ? void 0 : _this_urlInfo_searchParams3.begin) ? utilsTools.DateTime.toDate((_this_urlInfo5 = _this.urlInfo) == null ? void 0 : (_this_urlInfo_searchParams4 = _this_urlInfo5.searchParams) == null ? void 0 : _this_urlInfo_searchParams4.begin) : utilsTools.DateTime.toDate(utilsTools.DateTime.format(new Date(), 'YYYY/MM/DD') + ' 00:00:00');
            }
        }
        _bindEventLogger(_this, EVENTS);
        options.onInitializing == null ? void 0 : options.onInitializing.call(options, _this); // 在初始化时，执行回调 支持 i18n logger
        if (_this.options.autoPlay) {
            _this.playing = true;
        }
        _this._initClassName();
        // 画布需要渲染在 this.contentControl.$content 内
        _this.contentControl = new Content({
            getContainer: function getContainer() {
                return _this.$container;
            },
            scaleMode: _this.scaleMode
        });
        _this.contentControl.on(EVENTS.control.contentRerender, function(info) {
            _this.emit(EVENTS.control.contentRerender, info);
        });
        //  zoom utils
        __zoom(_this, _this.contentControl.$content, _extends({}, _this.options.zoomOptions || {}, {
            onTap: function onTap() {
                var _this__interactiveResult_setTimeoutShow, _this__interactiveResult;
                (_this__interactiveResult = _this._interactiveResult) == null ? void 0 : (_this__interactiveResult_setTimeoutShow = _this__interactiveResult.setTimeoutShow) == null ? void 0 : _this__interactiveResult_setTimeoutShow.call(_this__interactiveResult);
            }
        }));
        _this._volume = (_ref = (_ref1 = (_this_options_volumeOptions = _this.options.volumeOptions) == null ? void 0 : _this_options_volumeOptions.volume) != null ? _ref1 : _this.options.volume) != null ? _ref : 0.8;
        _this._muted = (_ref2 = (_ref3 = (_this_options_volumeOptions1 = _this.options.volumeOptions) == null ? void 0 : _this_options_volumeOptions1.muted) != null ? _ref3 : _this.options.muted) != null ? _ref2 : false;
        // playbackSpeed 是 萤石标准流倍速字段
        _this._speed = +((_ref4 = (_ref5 = (_this_options_speedOptions = _this.options.speedOptions) == null ? void 0 : _this_options_speedOptions.value) != null ? _ref5 : (_this_urlInfo = _this.urlInfo) == null ? void 0 : (_this_urlInfo_searchParams = _this_urlInfo.searchParams) == null ? void 0 : _this_urlInfo_searchParams.playbackSpeed) != null ? _ref4 : 1);
        _this._mobileInnerWidthHeight = _this._mobileInnerWidthHeight.bind(_this);
        _this._throttleMobileInnerWidthHeight = throttle(_this._mobileInnerWidthHeight, 20).bind(_this);
        _this._onDblClickFullscreen = debounce(_this._onDblClickFullscreen, 20).bind(_this);
        _this._headerMoreControlShow = debounce(_this._headerMoreControlShow.bind(_this), 200);
        _this._footerMoreControlShow = debounce(_this._footerMoreControlShow.bind(_this), 200);
        _this.destroyed = false;
        // 标准流暂时仅支持 TEMPLATES 中的配置，多余的展示不生效（如电子放大等），待版本更新后才能支持。
        //
        // 下面根据播放类型决定初始渲染使用的「主题数据 / 模板」，规则如下：
        // 关键点：themeData 只要不是 undefined（即便显式传入 null）就以它为准，
        //        仅当未传（undefined）时才回退到对应的标准模板；
        //        因此 themeData: null 表示「不展示主题」，而非回退到默认模板。
        var themeData = (_this_options = _this.options) == null ? void 0 : _this_options.themeData; // IThemeData | null | undefined
        var template = (_this_options1 = _this.options) == null ? void 0 : _this_options1.template; //  ThemeTemplateType | string | undefined
        var initialThemeData;
        // hls ezhls flv mp4 不支持 template
        if (options.type === 'hls' || options.type === 'ezhls') {
            // hls / ezhls：@3.1.1 起支持自定义 themeData，但不支持标准提供的模板；未传时回退 hlsLiveTemplate
            // FIXME: themeData 部分控件在 hls 下不生效，开发者需自行斟酌
            initialThemeData = themeData !== undefined ? themeData : _this.isEzvizPlaybackUrl(options.url) ? hlsRecTemplate : hlsLiveTemplate;
        } else if ([
            'flv',
            'mp4'
        ].includes(options.type)) {
            // flv / mp4：支持自定义 themeData，未传时回退到标准直播模板 LiveTemplate（2026-01-19 起支持自定义）
            initialThemeData = themeData !== undefined ? themeData : _this.isEzvizPlaybackUrl(options.url) ? RecTemplate : LiveTemplate;
        } else {
            var _ref6;
            // 其余类型（如 ezopen 私有流）：template 优先级高于 themeData，二者都未设置时为 null
            initialThemeData = (_ref6 = template != null ? template : themeData) != null ? _ref6 : null;
        }
        _this._renderTheme(initialThemeData);
        _this._addEventListener();
        _themeEventemitter(_this);
        return _this;
    }
    var _proto = Theme.prototype;
    /**
   * 根据播放地址解析当前播放类型
   */ _proto._resolvePlayType = function _resolvePlayType(url) {
        var target = url || '';
        var urlInfo = target ? utilsTools.parseEzopenUrl(target) : {};
        if (utilsTools.isEzvizPlaybackUrl(target)) {
            var _urlInfo_searchParams;
            if ((urlInfo == null ? void 0 : urlInfo.recType) === 'cloud' && (urlInfo == null ? void 0 : (_urlInfo_searchParams = urlInfo.searchParams) == null ? void 0 : _urlInfo_searchParams.busType) === '7') {
                // 标准流不支持云录制
                return 'cloudRecord';
            } else if ((urlInfo == null ? void 0 : urlInfo.recType) === 'cloud') {
                return 'cloudRec';
            } else {
                return 'rec';
            }
        } else if (utilsTools.isEzvizLiveUrl(target)) {
            return 'live';
        }
        return '';
    };
    /**
   * 重新调整播放器窗口大小
   *
   * Adjust the player window size
   * @param {number | string} width 宽度（number 类型默认px, 支持字符串大小 "100%" | "50vw"）
   * @param {number | string} height 高度（number 类型默认px, 支持字符串大小 "100%" | "50vh"）
   * @since 0.0.1
   * @example
   * ```ts
   * theme.resize(600, 400) // 600px * 400px
   * theme.resize("600px", "400px") // 600px * 400px
   * theme.resize("50%", "1vh")
   * theme.resize("2em", "2rem")
   * // 事件监听 event, 这里是具体的宽高（单位px）
   * theme.on(Theme.EVENTS.resize, (width: number, height: number) => {})
   * ```
   */ _proto.resize = function resize(width, height) {
        _resize(this, width, height);
    };
    /**
   * 全屏（支持PC/Mobile, 移动端默认 $container 旋转 90 度充满全屏, 层级 9999）；
   * 如果移动端屏幕已系统级别旋转 90° 或 270°，默认充满全屏（节点不旋转）
   * @since 0.0.1
   * @example
   * ```ts
   * theme.fullscreen()
   * // 事件监听
   * theme.on(Theme.EVENTS.fullscreenChange,
   *    ({isCurrentFullscreen, isFullscreen, isMobile}: {isCurrentFullscreen: boolean, isFullscreen: boolean, isMobile: boolean}) => {}
   * )
   * ```
   * @returns {Promise<void>}
   */ _proto.fullscreen = function fullscreen() {
        return _async_to_generator(function() {
            var _this__fullscreen;
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            (_this__fullscreen = this._fullscreen) == null ? void 0 : _this__fullscreen.fullscreen()
                        ];
                    case 1:
                        // 这里不要做其他操作， 防止 UI 和 api 结果不一致
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 退出全屏（支持PC/Mobile）,移动端不支持系统级别全屏
   *
   * Exits fullscreen mode (cross-platform support). Note: Mobile platforms are limited to application-level fullscreen only.
   * @since 0.0.1
   * @example
   * ```ts
   * theme.exitFullscreen()
   * // 事件监听 event
   * theme.on(Theme.EVENTS.fullscreenChange,
   *    ({isCurrentFullscreen, isFullscreen, isMobile}: {isCurrentFullscreen: boolean, isFullscreen: boolean, isMobile: boolean}) => {}
   * )
   * ```
   * @returns {Promise<void>}
   */ _proto.exitFullscreen = function exitFullscreen() {
        return _async_to_generator(function() {
            var _this__fullscreen;
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            (_this__fullscreen = this._fullscreen) == null ? void 0 : _this__fullscreen.exitFullscreen()
                        ];
                    case 1:
                        // 这里不要做其他操作， 防止 UI 和 api 结果不一致
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 切换主题（不会改变播放器的状态， 但是会打断其他操作如录制、对讲和云台控制等）， 如果传空值，则清空主题
   *
   * Change theme (does not affect player state but may disrupt ongoing operations like recording, talk, or PTZ control). Passing an `null` value clears the theme.
   * @param {IThemeData} themeData IThemeData
   * @since 0.0.1
   * @example
   * ```ts
   * theme.changeTheme({...})
   * // 事件监听 event
   * theme.on(Theme.EVENTS.changeTheme)
   * ```
   * @returns {void}
   */ _proto.changeTheme = function changeTheme(themeData) {
        this._renderTheme(themeData);
        this.emit == null ? void 0 : this.emit.call(this, EVENTS.changeTheme, themeData);
    };
    /**
   * 设置封面(仅设置，不会默认展示出来)
   * @param {string=} poster 封面地址， 当 poster = ''  不展示
   * @since 0.0.1
   * @example
   * ```ts
   * theme.setPoster("https://...................")
   * theme.setPoster("data:image/jpeg;base64,/............")
   * ```
   * @returns {void}
   */ _proto.setPoster = function setPoster(poster) {
        var _this_posterControl;
        (_this_posterControl = this.posterControl) == null ? void 0 : _this_posterControl.setPoster(poster);
    };
    /**
   * @description 设置日志配置
   * @since 0.0.1
   * @param {LoggerOptions} options - 日志配置
   */ _proto.setLoggerOptions = function setLoggerOptions(options) {
        if (options === void 0) options = {};
        var _this_logger, _this;
        (_this_logger = this.logger) == null ? void 0 : _this_logger.setOptions(options);
        (_this = this) == null ? void 0 : _this.emit(EVENTS.setLoggerOptions, options);
    };
    /**
   * 设置视频画面缩放模式
   * @since 1.0.1
   * @param {0 | 1 | 2} scaleMode - 缩放模式， 0: 窗口铺满， 1: 等比缩放大边铺满， 2: 等比缩放小边铺满
   */ _proto.setScaleMode = function setScaleMode(scaleMode) {
        if ([
            0,
            1,
            2
        ].includes(+scaleMode)) {
            var _this_contentControl_setScaleMode, _this_contentControl;
            this.scaleMode = +scaleMode;
            (_this_contentControl = this.contentControl) == null ? void 0 : (_this_contentControl_setScaleMode = _this_contentControl.setScaleMode) == null ? void 0 : _this_contentControl_setScaleMode.call(_this_contentControl, +scaleMode);
            var classList = this.$container.classList;
            for(var _iterator = _create_for_of_iterator_helper_loose(classList), _step; !(_step = _iterator()).done;){
                var item = _step.value;
                if (item.startsWith("" + PREFIX_CLASS + "-scale-mode-")) {
                    classList.remove(item);
                }
            }
            if (this.scaleMode === 0) {
                this.$container.classList.add("" + PREFIX_CLASS + "-scale-mode-full");
            } else if (this.scaleMode === 1) {
                this.$container.classList.add("" + PREFIX_CLASS + "-scale-mode-auto");
            } else if (this.scaleMode === 2) {
                this.$container.classList.add("" + PREFIX_CLASS + "-scale-mode-full-auto");
            }
        } else {
            var _this_logger;
            (_this_logger = this.logger) == null ? void 0 : _this_logger.warn('scaleMode must be 0 | 1 | 2');
        }
    };
    /**
   * 获取多语言文案
   *
   * 相比直接用 `theme.i18n.t()`：返回类型收窄为 `string`（底层签名是 `string | number`，
   * 调用处不必再写 `as string`）。缺失 key 的兜底由 i18n 实例上的 `customizeMissing`
   * 统一处理，因此两者在兜底行为上一致。
   * @param scope 多语言 key
   * @param variables 插值变量，如 `{ zoom: 8 }`；传 `defaultvalue` 可指定自己的兜底文案
   * @returns 文案；scope 不存在时返回「未知问题 【scope】」
   * @example
   * ```ts
   * theme.t('ZOOM_LIMIT_MAX', { zoom: 8 });
   * theme.t('NOT_EXIST_KEY'); // 未知问题 【NOT_EXIST_KEY】
   * theme.t('NOT_EXIST_KEY', { defaultvalue: '自定义兜底' }); // 自定义兜底
   * ```
   */ _proto.t = function t(scope, variables) {
        return this.i18n.t(scope, variables);
    };
    /**
   * 语言包缺 key 时的兜底文案（`customizeMissing` 的实现）
   *
   * 注意底层是把本方法的返回值「原样返回」、不再做插值，所以这里借
   * `i18n.t(UNKNOWN_ISSUE)` 完成插值。而这一次取值本身也可能缺失
   * （如 `language` 传了不存在的语言，当前语言包整体不存在），
   * 那会再次回调到这里造成无限递归，因此用重入标记兜住，退化为直接返回原始 scope。
   *
   * 注：`options.locales` 与内置语言包是深合并，无法移除内置的 UNKNOWN_ISSUE，
   * 因此正常配置下不会走到退化分支。
   * @param scope 缺失的多语言 key
   * @param variables 原始插值变量
   */ _proto._missingText = function _missingText(scope, variables) {
        // 兜底文案自身也缺失（如当前语言的语言包不存在）：直接返回最初的 scope，
        // 而不是兜底 key 本身，否则用户看到的是 'UNKNOWN_ISSUE' 这种无意义内容
        if (this._missingScope !== null) return "" + this._missingScope;
        this._missingScope = scope;
        try {
            // scope 放在最后，避免调用方传入同名变量把它覆盖掉
            return this.i18n.t(UNKNOWN_ISSUE_KEY, _extends({}, variables, {
                scope: scope
            }));
        } finally{
            this._missingScope = null;
        }
    };
    /**
   * 销毁包括事件、控件 ...
   *
   * Destroy (including events, controls...)
   * @since 0.0.1
   * @returns {void}
   * @example
   * ```ts
   * theme.destroy()
   * // 事件监听
   * theme.on(Theme.EVENTS.theme.beforeDestroy, () => {}) // 主题销毁前
   * theme.on(Theme.EVENTS.theme.destroyed, () => {}) // // 主题销毁后
   * ```
   */ _proto.destroy = function destroy() {
        var _this = this;
        var // 中止在途的模板请求，避免其回调在已销毁的 theme 上继续执行
        _this__templateAbortController, _this_contentControl, _this_$container;
        if (!this.$container || this.destroyed) {
            // 防止多次销毁
            return;
        }
        this.emit(EVENTS.theme.beforeDestroy);
        (_this__templateAbortController = this._templateAbortController) == null ? void 0 : _this__templateAbortController.abort();
        this._templateAbortController = null;
        this._removeEventListener();
        _unmountedControls(this);
        (_this_contentControl = this.contentControl) == null ? void 0 : _this_contentControl.destroy();
        this.contentControl = null;
        if (this._resizeOverflowTimer) {
            clearTimeout(this._resizeOverflowTimer);
            this._resizeOverflowTimer = null;
        }
        // 清除样式类名
        Array.from(((_this_$container = this.$container) == null ? void 0 : _this_$container.classList) || []).forEach(function(className) {
            var regex = new RegExp("^" + PREFIX_CLASS + "-", 'g');
            if (regex.test(className)) {
                _this.$container.classList.remove(className);
            }
        });
        this.$container.classList.remove("" + PREFIX_CLASS);
        this._themeData = null;
        // if (this.i18n) this.i18n = null!; // 注释是为了防止出错
        this.recMonth = []; // 清空数据
        this._videoInfo = {};
        this.emit(EVENTS.theme.destroyed);
        this.removeAllListeners();
        // if (this.logger) this.logger = null!; // 注释是为了防止出错
        // 销毁后，将 destroyed 设置为 true
        this.destroyed = true;
    };
    /**
   * 判断是否为萤石播放地址（直播或回放，私有流 `ezopen://` 与标准流 flv / hls 都算）
   *
   * 只校验 `?` 之前的部分，查询参数不参与判断。判定规则见 `@ezuikit/utils-tools` 的 `isEzvizUrl`。
   *
   * 注意：`options.isEzviz` 为 `true`（默认值）时直接返回 `true`，不再看地址；
   * 需要按地址判定时请显式传 `isEzviz: false`。
   *
   * @param url - 待判断的地址，省略时使用当前播放地址 `theme.url`
   * @returns 是萤石播放地址返回 `true`，否则返回 `false`
   * @sine 3.2.0
   * @example
   * ```ts
   * theme.isEzvizUrl(); // 判断当前 theme.url
   * theme.isEzvizUrl('ezopen://open.ys7.com/BW3143164/1.hd.live'); // true
   * theme.isEzvizUrl('https://example.com/a.flv'); // false
   * ```
   */ _proto.isEzvizUrl = function isEzvizUrl1(url) {
        if (this.options.isEzviz) return true;
        return utilsTools.isEzvizUrl(url || this._url || '');
    };
    /**
   * 判断是否为萤石直播（预览）地址，包括私有流与标准流
   *
   * - `ezopen://` 地址：路径以 `.live` 结尾
   * - `http(s)://` 地址：路径包含 `/openlive/`
   *
   * @param url - 待判断的地址，省略时使用当前播放地址 `theme.url`
   * @returns 是萤石直播地址返回 `true`，否则返回 `false`
   * @sine 3.2.0
   * @example
   * ```ts
   * theme.isEzvizLiveUrl('ezopen://open.ys7.com/BW3143164/1.hd.live'); // true
   * theme.isEzvizLiveUrl('ezopen://open.ys7.com/BW3143164/1.rec'); // false
   * ```
   */ _proto.isEzvizLiveUrl = function isEzvizLiveUrl1(url) {
        return utilsTools.isEzvizLiveUrl(url || this._url || '');
    };
    /**
   * 判断是否为萤石回放地址，包括私有流与标准流
   *
   * - `ezopen://` 地址：路径以 `.rec` 结尾（如 `1.rec`、`1.cloud.rec`、`1.hd.local.rec`）
   * - `http(s)://` 地址：路径包含 `/openpb/`
   *
   * @param url - 待判断的地址，省略时使用当前播放地址 `theme.url`
   * @returns 是萤石回放地址返回 `true`，否则返回 `false`
   * @sine 3.2.0
   * @example
   * ```ts
   * theme.isEzvizPlaybackUrl('ezopen://open.ys7.com/BW3143164/1.cloud.rec'); // true
   * theme.isEzvizPlaybackUrl('ezopen://open.ys7.com/BW3143164/1.hd.live'); // false
   * ```
   */ _proto.isEzvizPlaybackUrl = function isEzvizPlaybackUrl1(url) {
        // 未设置地址时 utils-tools 内部会对 undefined 调 split 而抛错，这里兜底成空串
        return utilsTools.isEzvizPlaybackUrl(url || this._url || '');
    };
    // ==============================================================================================
    // 私有方法
    // ==============================================================================================
    /** 初始化配置项 */ _proto._initOptions = function _initOptions(options) {
        var _this = this;
        if (options === void 0) options = {};
        var _ref;
        var _this_options_loggerOptions, _this_options_extraParams, _this_options_extraParams1, _this_options_definitionOptions;
        // 先对模块级默认配置做一次深拷贝，得到全新的嵌套对象/数组，
        // 避免 this.options 与 THEME_DEFAULT_OPTIONS（如 mobileExtendOptions.controls、env、loggerOptions）
        // 共享引用而在多实例间相互污染。
        // 仍对用户 options 使用 clone:false —— container 可能是 DOM 节点/函数，深拷贝会破坏它。
        var defaults = deepmerge({}, THEME_DEFAULT_OPTIONS);
        this.options = deepmerge(defaults, options, {
            clone: false
        });
        this._url = this.options.url;
        // ⚠警告 （./utils/interactiveHF.ts）
        // PC 中窗口鼠标在header footer 移动（mousemove）, 不允许消失及不要冒泡
        // Mobile 中窗口点击在header footer 上（pointerdown/touchstart）, 不允许消失及不要冒泡
        if (typeof this.options.container === 'function') {
            this.$container = this.options.container();
        } else {
            this.$container = this.options.container;
        }
        if (!this.$container) throw new Error('container option is required!');
        if ([
            'VIDEO',
            'CANVAS'
        ].includes(this.$container.tagName)) {
            throw new Error('container node cannot be video or canvas!');
        }
        this.staticPath = this.options.staticPath;
        this.logger = Logger(_extends({}, this.options.loggerOptions || {}, {
            name: ((_ref = (_this_options_loggerOptions = this.options.loggerOptions) == null ? void 0 : _this_options_loggerOptions.name) != null ? _ref : 'theme') + (typeof this.options.id === 'string' ? ' #' + this.options.id : '')
        }));
        this.logger.log(navigator.userAgent || 'unknown');
        this.logger.log('[Theme Version] ', Theme.THEME_VERSION);
        if ('container' in this.options) {
            // JSON 不能序列化dom节点, 不要使用 this.options.container, 请使用 this.container
            delete this.options.container;
        }
        // 凭据不进日志：这条 log 在生产产物里依然存在（strip 插件只剥离 console.*，
        // 不处理 logger 实例方法），直接打印 options 等于把 accessToken 暴露在控制台
        var _this_options = this.options; _this_options.accessToken; _this_options.token; var loggableOptions = _object_without_properties_loose(_this_options, [
            "accessToken",
            "token"
        ]);
        try {
            this.logger.log('[options] \n', JSON.stringify(loggableOptions));
        } catch (error) {
            this.logger.log('[options] \n', loggableOptions);
        }
        var language = this.options.language || 'zh';
        // 深拷贝内置语言包，避免与模块级 zh/en 常量共享引用（I18n 若对其做合并/修改会污染全局）
        var baseLocales = deepmerge({}, {
            zh: zh,
            en: en
        });
        var locales = deepmerge(baseLocales, this.options.locales || {}, {
            clone: false
        });
        // prettier-ignore
        this.i18n = new I18n(locales, {
            defaultLocale: language,
            // 语言包缺 key 时，底层默认返回 `[missing "zh.XXX" translation]`，
            // 这种占位串一旦透到 UI 上对用户毫无意义。挂在 i18n 实例上统一兜底，
            // 这样控件内直接调用 `i18n.t()` 的地方也能受益，无需逐处改造。
            customizeMissing: function customizeMissing(scope, variables) {
                return _this._missingText(scope, variables);
            }
        });
        this.services = new Services({
            sdkType: this.options.sdkType,
            baseURL: this.options.env ? this.options.env.domain : null,
            accessToken: this.options.accessToken,
            token: this.options.token || {},
            // ezopen 接口扩展参数
            ezopenParams: ((_this_options_extraParams = this.options.extraParams) == null ? void 0 : _this_options_extraParams.ezopenParams) || {},
            // 取流扩展参数
            // 9.0.14 (OPOOL-11457): wsParams 历史已声明但透传断链，本版本接通
            //   业务通过 extraParams.wsParams 传自定义 URL query 键值对，透传拼到 wss URL
            wsParams: ((_this_options_extraParams1 = this.options.extraParams) == null ? void 0 : _this_options_extraParams1.wsParams) || {},
            // 播放地址里没有 timeZone 参数时（如 flv / hls 标准流）回退到配置项
            timeZone: this.options.timeZone,
            url: this.options.url,
            videoLevelList: ((_this_options_definitionOptions = this.options.definitionOptions) == null ? void 0 : _this_options_definitionOptions.list) || this.options.videoLevelList || [],
            clientType: this.options.clientType
        });
        this.setScaleMode(this.options.scaleMode);
    };
    /**
   * 初始化设置类名和设置宽高
   */ _proto._initClassName = function _initClassName() {
        var _this_options, _this_options1;
        // prettier-ignore
        this.$container.classList.add(PREFIX_CLASS, Utils.isMobile ? PREFIX_CLASS + "-mobile" : PREFIX_CLASS + "-pc");
        if ([
            'ezopen',
            'flv',
            'hls',
            'mp4'
        ].includes(this.options.type)) {
            this.$container.classList.add(PREFIX_CLASS + "-" + this.options.type);
        }
        if ([
            'en',
            'zh'
        ].includes(this.options.language || 'zh')) {
            this.$container.classList.add(PREFIX_CLASS + "-lang-" + (this.options.language || 'zh'));
        }
        if (typeof this.options.className === 'string') {
            this.$container.classList.add(this.options.className);
        }
        this.resize((_this_options = this.options) == null ? void 0 : _this_options.width, (_this_options1 = this.options) == null ? void 0 : _this_options1.height);
    };
    /**
   * 渲染主题
   * @param themeData - 主题数据
   * @returns
   */ _proto._renderTheme = function _renderTheme1(data) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                _renderTheme(this, data);
                return [
                    2
                ];
            });
        }).call(this);
    };
    /**
   * 移动端resize 获取屏幕宽高(innerHeight 和 innerWidth)。
   *
   * 不做 dpr 的计算;
   * 不做 dpr 的计算;
   * 不做 dpr 的计算;
   */ _proto._mobileInnerWidthHeight = function _mobileInnerWidthHeight() {
        if (Utils.isMobile) {
            var // 这两个禁止自定义
            // prettier-ignore
            _this_$container_style, _this_$container, // prettier-ignore
            _this_$container_style1, _this_$container1;
            // WARN: meta 不要添加 viewport-fit=cover
            // 获取屏幕可视区域， 防止被窗口被覆盖
            var height = Math.floor(window.innerHeight);
            var width = Math.floor(window.innerWidth);
            (_this_$container = this.$container) == null ? void 0 : (_this_$container_style = _this_$container.style) == null ? void 0 : _this_$container_style.setProperty("--" + PREFIX_CLASS + "-mobile-inner-height", "" + height + "px");
            (_this_$container1 = this.$container) == null ? void 0 : (_this_$container_style1 = _this_$container1.style) == null ? void 0 : _this_$container_style1.setProperty("--" + PREFIX_CLASS + "-mobile-inner-width", "" + width + "px");
        }
    };
    /**
   * 添加事件监听 （全屏，旋转方向 ）
   */ _proto._addEventListener = function _addEventListener() {
        var _this = this;
        // ------------------------------  全屏 -----------------------------
        this._fullscreen = new Fullscreen$1(this.$container, {
            prefix: PREFIX_CLASS,
            // 全屏变化
            onChange: function onChange(info) {
                if (info.isCurrentFullscreen) {
                    _this.emit(EVENTS.fullscreen);
                } else if (_this._isCurrentFullscreen) {
                    _this.emit(EVENTS.exitFullscreen);
                }
                _this._isCurrentFullscreen = info.isCurrentFullscreen;
                _this.emit(EVENTS.fullscreenChange, _extends({}, info, {
                    orientationAngle: _this._orientationAngle
                }));
                _this._isRotated();
                if (Utils.isMobile && !_this._isCurrentFullscreen) {
                    var _this_controls;
                    if ((_this_controls = _this.controls) == null ? void 0 : _this_controls.ptzControl) _this.controls.ptzControl.reset();
                }
            }
        });
        // ------------------------------  旋转方向 -----------------------------
        var rotateOrientation = function rotateOrientation(orientation) {
            if (_this.$container) {
                var // 重置移除旋转角度
                _this_$container_classList;
                (_this_$container_classList = _this.$container.classList) == null ? void 0 : _this_$container_classList.remove("" + PREFIX_CLASS + "-angle-0", "" + PREFIX_CLASS + "-angle-90", "" + PREFIX_CLASS + "-angle-180", "" + PREFIX_CLASS + "-angle-270");
                // 屏幕旋转并是全屏的状态下
                // orientation.angle = 0 或 orientation.angle = 180  播放窗口旋转 90 度， 全屏充满
                // orientation.angle = 90 或 orientation.angle = 270 播放窗口旋转 0 度， 全屏充满
                switch(orientation.angle){
                    case 0:
                        _this.$container.classList.add("" + PREFIX_CLASS + "-angle-0");
                        break;
                    case 90:
                        _this.$container.classList.add("" + PREFIX_CLASS + "-angle-90");
                        break;
                    case 180:
                        _this.$container.classList.add("" + PREFIX_CLASS + "-angle-180");
                        break;
                    case 270:
                        _this.$container.classList.add("" + PREFIX_CLASS + "-angle-270");
                        break;
                }
                if (_this.orientationAngle !== orientation.angle) {
                    // 屏幕方向变换
                    _this.emit(EVENTS.orientationChange, orientation.angle);
                }
                _this._orientationAngle = orientation.angle;
                // 旋转过后获取可视内容区的高宽 （防止 window resize（已知 iPad Chrome 有这个问题） 可能获取的最终值不对， 需要旋转完成后再次获取一次）
                _this._mobileInnerWidthHeight();
                _this._isRotated();
            }
        };
        // 屏幕旋转方向
        // prettier-ignore
        var _Utils_orientationEventListener = Utils.orientationEventListener(rotateOrientation), orientation = _Utils_orientationEventListener[0], cleanupOrientation = _Utils_orientationEventListener[1];
        this._cleanupOrientation = cleanupOrientation;
        rotateOrientation(orientation);
        // 移动端resize 获取可视内容区的高宽(innerHeight 和 innerWidth)
        this._mobileInnerWidthHeight();
        window.addEventListener('resize', this._throttleMobileInnerWidthHeight);
        // ------------------------------  resize observer ----------------------------
        // istanbul ignore next -- jsdom has no layout engine; clientWidth/height-driven resize bucketing is not exercisable in unit tests
        // prettier-ignore
        this._cleanUpResizeObserver = Utils.resizeObserver(this.$container, throttle(function() {
            var // 窗口尺寸变化时，设置窗口超出隐藏，防止出现滚动条
            _this_$container;
            // 全屏时 resize 会触发多次 只取整数
            // 这里不要使用 $containerWarp.getBoundingClientRect() 获取宽和高  因为会出现小数导致两次(设置后的值和设置后再次获取的值)的宽高不一致 (因为缩放后取整设置，再次获取还有可能是带小数的然后取整 对比两次不一致，一般在屏幕缩放百分比变化和浏览器页面缩放时出现)，致使一直触发 resize 事件
            var width = Math.floor(_this.$container.clientWidth);
            var height = Math.floor(_this.$container.clientHeight);
            // 响应式档位类名（纯逻辑见 ./Theme/overflow computeSizeClasses）
            var sizeClasses = computeSizeClasses(width, height, PREFIX_CLASS);
            sizeClasses.add.forEach(function(c) {
                return _this.$container.classList.add(c);
            });
            sizeClasses.remove.forEach(function(c) {
                return _this.$container.classList.remove(c);
            });
            //
            if (_this.width !== width || _this.height !== height) {
                var _this_controls;
                // prettier-ignore
                _this.emit(Theme.EVENTS.resize, {
                    width: width,
                    height: height,
                    isCurrentFullscreen: _this.isCurrentFullscreen,
                    orientationAngle: _this.orientationAngle
                });
                _this._width = width;
                _this._height = height;
                if ((_this_controls = _this.controls) == null ? void 0 : _this_controls.timeLineControl) {
                    var _this_$container_querySelector;
                    var rcFooterRightWidth = ((_this_$container_querySelector = _this.$container.querySelector("." + PREFIX_CLASS + "-rec-footer-right")) == null ? void 0 : _this_$container_querySelector.clientWidth) || 0;
                    _this.controls.timeLineControl.setWidth(width - rcFooterRightWidth);
                }
                // header 和 footer 使用防抖去实现， 避免频繁触发，
                _this._headerMoreControlShow();
                _this._footerMoreControlShow();
            }
            (_this_$container = _this.$container) == null ? void 0 : _this_$container.classList.add("" + PREFIX_CLASS + "-overflow-hidden");
            if (_this._resizeOverflowTimer) {
                clearTimeout(_this._resizeOverflowTimer);
                _this._resizeOverflowTimer = null;
            }
            // 窗口尺寸变化时，设置窗口超出隐藏，防止出现滚动条
            _this._resizeOverflowTimer = setTimeout(function() {
                var _this_$container;
                if (_this._resizeOverflowTimer) {
                    clearTimeout(_this._resizeOverflowTimer);
                    _this._resizeOverflowTimer = null;
                }
                (_this_$container = _this.$container) == null ? void 0 : _this_$container.classList.remove("" + PREFIX_CLASS + "-overflow-hidden");
            }, 200);
        }, 20));
        // dblClickFullscreen
        if (this.options.dblClickFullscreen && !Utils.isMobile) {
            // prettier-ignore
            this.$container.addEventListener('dblclick', this._onDblClickFullscreen);
        }
    };
    /**
   * 窗口尺寸变化判断头部是否需要隐藏控件展示在更多中
   * 尺寸变化结束时 进行判断，为了节省开销
   */ /* istanbul ignore next -- jsdom has no layout engine; clientWidth-driven header overflow (More) logic is not exercisable in unit tests */ _proto._headerMoreControlShow = function _headerMoreControlShow() {
        var _this = this;
        if (this._header) {
            var _this__header_$left, _this__header, _this__header_$right, _this__header1;
            // 判断 header 的控件是否能放置的下， 否则隐藏暂时 more 按钮
            // prettier-ignore
            var leftWidth = ((_this__header = this._header) == null ? void 0 : (_this__header_$left = _this__header.$left) == null ? void 0 : _this__header_$left.clientWidth) || 0;
            // prettier-ignore
            var rightWidth = ((_this__header1 = this._header) == null ? void 0 : (_this__header_$right = _this__header1.$right) == null ? void 0 : _this__header_$right.clientWidth) || 0;
            // 当header 中 left 和 right 宽度之和大于 header 宽度，则 header more 显示
            // 如果 header more 存在，则偏移量量宽度为 150，否则为 100, 因为隐藏多个控件时 right 会变短
            var showHeaderMore = shouldShowHeaderMore(this._width, leftWidth, rightWidth);
            if (showHeaderMore) {
                var _this_controls;
                if (!this._headerMoreControl && ((_this_controls = this.controls) == null ? void 0 : _this_controls.recControl)) {
                    var _this_controls_recControl, _this_controls1;
                    this._headerMoreControl = new More({
                        language: this.options.language,
                        locales: this.i18n.translations,
                        rootContainer: this.$container,
                        getPopupContainer: function getPopupContainer() {
                            var _this__header;
                            return (_this__header = _this._header) == null ? void 0 : _this__header.$right;
                        },
                        placement: 'br',
                        controls: this.controls,
                        open: false,
                        offset: [
                            0,
                            8
                        ],
                        wrapClassName: "" + PREFIX_CLASS + "-header-more",
                        onOpenChange: function onOpenChange(open) {
                            _this.emit(EVENTS.control.headerMorePanelOpenChange, open);
                        }
                    });
                    (_this_controls1 = this.controls) == null ? void 0 : (_this_controls_recControl = _this_controls1.recControl) == null ? void 0 : _this_controls_recControl.resetPopupContainer(this._headerMoreControl.$panel);
                }
                this.emit(Theme.EVENTS.control.headerMoreShowControlsChange, showHeaderMore);
            } else if (shouldRemoveHeaderMore(this._width, leftWidth, rightWidth)) {
                var _this_controls2;
                //
                if (this._headerMoreControl && ((_this_controls2 = this.controls) == null ? void 0 : _this_controls2.recControl)) {
                    var _this__header2, _this_controls_recControl1, _this_controls3, _this__headerMoreControl;
                    (_this_controls3 = this.controls) == null ? void 0 : (_this_controls_recControl1 = _this_controls3.recControl) == null ? void 0 : _this_controls_recControl1.resetPopupContainer((_this__header2 = this._header) == null ? void 0 : _this__header2.$right);
                    (_this__headerMoreControl = this._headerMoreControl) == null ? void 0 : _this__headerMoreControl.destroy();
                    this._headerMoreControl = null;
                    this.emit(Theme.EVENTS.control.headerMoreShowControlsChange, false);
                }
            }
        }
    };
    /**
   * 窗口尺寸变化判断底部是否需要隐藏控件展示在更多中（递归判断）
   * 尺寸变化结束时 进行判断，为了节省开销
   * @WARN：这里会闪一下， 原因：需要控件渲染后才知是否需要放置到 More 中，
   */ _proto._footerMoreControlShow = function _footerMoreControlShow() {
        this._displayMore();
    };
    /* istanbul ignore next -- jsdom has no layout engine; clientWidth-driven footer overflow (More) logic is not exercisable in unit tests */ _proto._displayMore = function _displayMore(depth) {
        var _this = this;
        if (depth === void 0) depth = 0;
        // 递归深度护栏：理论上每轮必定从 list 中取走一项，但 resize（节流 20ms）与
        // footerMore 判定（防抖 200ms）会与递归交替执行，窗口尺寸抖动时可能出现
        // 「刚收拢一项又被判定为可展开」的来回拉扯。控件总数是有限的（footer btnList 长度），
        // 超过该数量仍未见底，说明判定逻辑陷入振荡，直接中止而不是让调用栈继续增长。
        if (depth > DISPLAY_MORE_MAX_DEPTH) {
            var _this_logger;
            (_this_logger = this.logger) == null ? void 0 : _this_logger.warn("[_displayMore] recursion depth exceeded " + DISPLAY_MORE_MAX_DEPTH + ", aborted");
            return;
        }
        if (this._footer) {
            var _this__footer_$left, _this__footer_$right;
            // 判断 footer 的控件是否能放置的下， 否则隐藏暂时 more 按钮
            var leftWidth = ((_this__footer_$left = this._footer.$left) == null ? void 0 : _this__footer_$left.clientWidth) || 0;
            var rightWidth = ((_this__footer_$right = this._footer.$right) == null ? void 0 : _this__footer_$right.clientWidth) || 0;
            // 当footer 中 left 和 right 宽度之和大于 footer 宽度，则 footer more 显示
            var collapseControl = shouldCollapseFooter(this._width, leftWidth, rightWidth); // 收拢控件到 More 中
            if (collapseControl) {
                var _this__footer, _this__themeData_footer, _this__themeData, _this__footerMoreControl_list, _this__footerMoreControl, _this__footerMoreControl_list1, _this__footerMoreControl1;
                if (!this._footerMoreControl && ((_this__footer = this._footer) == null ? void 0 : _this__footer.$right)) {
                    this._footerMoreControl = new More({
                        language: this.options.language,
                        locales: this.i18n.translations,
                        rootContainer: this.$container,
                        getPopupContainer: function getPopupContainer() {
                            var _this__footer;
                            return (_this__footer = _this._footer) == null ? void 0 : _this__footer.$right;
                        },
                        placement: 'tr',
                        controls: this.controls,
                        open: false,
                        offset: [
                            0,
                            -8
                        ],
                        wrapClassName: "" + PREFIX_CLASS + "-footer-more",
                        onOpenChange: function onOpenChange(open) {
                            _this.emit(EVENTS.control.footerMorePanelOpenChange, open);
                        }
                    });
                }
                //
                var list = (((_this__themeData = this._themeData) == null ? void 0 : (_this__themeData_footer = _this__themeData.footer) == null ? void 0 : _this__themeData_footer.btnList) || []).filter(function(item) {
                    var _this__footerMoreControl;
                    var index = (((_this__footerMoreControl = _this._footerMoreControl) == null ? void 0 : _this__footerMoreControl.list) || []).findIndex(function(item1) {
                        var _this_controls;
                        return item1.control === ((_this_controls = _this.controls) == null ? void 0 : _this_controls["" + item.iconId + "Control"]);
                    });
                    return index === -1;
                });
                if (list.length <= 0) return;
                if (((_this__footerMoreControl = this._footerMoreControl) == null ? void 0 : (_this__footerMoreControl_list = _this__footerMoreControl.list) == null ? void 0 : _this__footerMoreControl_list.length) === 0) {
                    // 为什么是两个， 因为More 也占用一个位置
                    var popList = [
                        list.pop(),
                        list.pop()
                    ];
                    for(var _iterator = _create_for_of_iterator_helper_loose(popList), _step; !(_step = _iterator()).done;){
                        var item = _step.value;
                        if (item) {
                            var _this_controls, _control_$container, _control_$container1, _this__footerMoreControl2;
                            var key = "" + item.iconId + "Control";
                            var control = (_this_controls = this.controls) == null ? void 0 : _this_controls[key];
                            // 控件可能已被模板移除，取不到就跳过，不要往 More 里塞空实例
                            if (!control) continue;
                            var width = ((_control_$container = control.$container) == null ? void 0 : _control_$container.clientWidth) || 0;
                            var height = ((_control_$container1 = control.$container) == null ? void 0 : _control_$container1.clientHeight) || 0;
                            control.resetPopupContainer == null ? void 0 : control.resetPopupContainer.call(control, this._footerMoreControl.$panel, 'prepend');
                            (_this__footerMoreControl2 = this._footerMoreControl) == null ? void 0 : _this__footerMoreControl2.add(key, item.part, control, {
                                width: width,
                                height: height
                            });
                        }
                    }
                } else if (this._footerMoreControl) {
                    var item1 = list.pop();
                    if (item1) {
                        var _this_controls1, _control_$container2, _control_$container3, _this__footerMoreControl3;
                        var key1 = "" + item1.iconId + "Control";
                        var control1 = (_this_controls1 = this.controls) == null ? void 0 : _this_controls1[key1];
                        if (!control1) return;
                        var width1 = ((_control_$container2 = control1.$container) == null ? void 0 : _control_$container2.clientWidth) || 0;
                        var height1 = ((_control_$container3 = control1.$container) == null ? void 0 : _control_$container3.clientHeight) || 0;
                        control1.resetPopupContainer == null ? void 0 : control1.resetPopupContainer.call(control1, this._footerMoreControl.$panel, 'prepend');
                        (_this__footerMoreControl3 = this._footerMoreControl) == null ? void 0 : _this__footerMoreControl3.add(key1, item1.part, control1, {
                            width: width1,
                            height: height1
                        });
                    } else {
                        return;
                    }
                }
                // prettier-ignore
                this.emit(Theme.EVENTS.control.footerMoreShowControlsChange, !!this._footerMoreControl, (_this__footerMoreControl1 = this._footerMoreControl) == null ? void 0 : (_this__footerMoreControl_list1 = _this__footerMoreControl1.list) == null ? void 0 : _this__footerMoreControl_list1.map(function(item) {
                    return item.key;
                }));
                if (this._footerMoreControl) {
                    // 防止 More 不存在导致死循环
                    this._displayMore(depth + 1);
                }
            } else {
                var _this__footerMoreControl_list2, _this__footerMoreControl4, _this__footerMoreControl_list3, _this__footerMoreControl5;
                // 展开阈值（纯逻辑见 ./Theme/overflow computeFooterExpandOffset）
                var offset = computeFooterExpandOffset(((_this__footerMoreControl4 = this._footerMoreControl) == null ? void 0 : (_this__footerMoreControl_list2 = _this__footerMoreControl4.list) == null ? void 0 : _this__footerMoreControl_list2.length) ? this._footerMoreControl.list[0].width : undefined);
                if (((_this__footerMoreControl5 = this._footerMoreControl) == null ? void 0 : (_this__footerMoreControl_list3 = _this__footerMoreControl5.list) == null ? void 0 : _this__footerMoreControl_list3.length) && shouldExpandFooter(this._width, leftWidth, rightWidth, offset)) {
                    var _this__footerMoreControl6, _this__footerMoreControl_list4, _this__footerMoreControl7, _this__footerMoreControl_list5, _this__footerMoreControl8;
                    // 110 是为了保住个别控件的宽度超出已知的值， 如英文下 按钮的宽度
                    // 从 More 中一次移除一个控件到 header/footer 中
                    //
                    var item2 = (_this__footerMoreControl6 = this._footerMoreControl) == null ? void 0 : _this__footerMoreControl6.list.shift();
                    if (item2) {
                        var _this__footerMoreControl9;
                        if (item2.part === 'left') {
                            var _item_control_resetPopupContainer, _item_control;
                            (_item_control = item2.control) == null ? void 0 : (_item_control_resetPopupContainer = _item_control.resetPopupContainer) == null ? void 0 : _item_control_resetPopupContainer.call(_item_control, this._footer.$left, 'append');
                        } else if (item2.part === 'right') {
                            var _this__footerMoreControl_list6, _this__footerMoreControl10;
                            if (((_this__footerMoreControl10 = this._footerMoreControl) == null ? void 0 : (_this__footerMoreControl_list6 = _this__footerMoreControl10.list) == null ? void 0 : _this__footerMoreControl_list6.length) === 0) {
                                var _item_control_resetPopupContainer1, _item_control1;
                                (_item_control1 = item2.control) == null ? void 0 : (_item_control_resetPopupContainer1 = _item_control1.resetPopupContainer) == null ? void 0 : _item_control_resetPopupContainer1.call(_item_control1, this._footer.$right, 'append');
                            } else {
                                var _item_control_resetPopupContainer2, _item_control2;
                                (_item_control2 = item2.control) == null ? void 0 : (_item_control_resetPopupContainer2 = _item_control2.resetPopupContainer) == null ? void 0 : _item_control_resetPopupContainer2.call(_item_control2, this._footer.$right, 'before', this._footerMoreControl.$container);
                            }
                        }
                        (_this__footerMoreControl9 = this._footerMoreControl) == null ? void 0 : _this__footerMoreControl9.remove(item2.control);
                    }
                    if (((_this__footerMoreControl7 = this._footerMoreControl) == null ? void 0 : (_this__footerMoreControl_list4 = _this__footerMoreControl7.list) == null ? void 0 : _this__footerMoreControl_list4.length) === 1) {
                        var _this__footerMoreControl11, _this__footerMoreControl_destroy, _this__footerMoreControl12;
                        // 最后一个， 移除 More
                        var item11 = (_this__footerMoreControl11 = this._footerMoreControl) == null ? void 0 : _this__footerMoreControl11.list.shift();
                        if (item11) {
                            var _this__footerMoreControl13;
                            if (item11.part === 'left') {
                                var _item1_control_resetPopupContainer, _item1_control;
                                (_item1_control = item11.control) == null ? void 0 : (_item1_control_resetPopupContainer = _item1_control.resetPopupContainer) == null ? void 0 : _item1_control_resetPopupContainer.call(_item1_control, this._footer.$left, 'append');
                            } else if (item11.part === 'right') {
                                var _item1_control_resetPopupContainer1, _item1_control1;
                                (_item1_control1 = item11.control) == null ? void 0 : (_item1_control_resetPopupContainer1 = _item1_control1.resetPopupContainer) == null ? void 0 : _item1_control_resetPopupContainer1.call(_item1_control1, this._footer.$right, 'append');
                            }
                            (_this__footerMoreControl13 = this._footerMoreControl) == null ? void 0 : _this__footerMoreControl13.remove(item11.control);
                        }
                        (_this__footerMoreControl12 = this._footerMoreControl) == null ? void 0 : (_this__footerMoreControl_destroy = _this__footerMoreControl12.destroy) == null ? void 0 : _this__footerMoreControl_destroy.call(_this__footerMoreControl12);
                        this._footerMoreControl = null;
                    }
                    // prettier-ignore
                    this.emit(Theme.EVENTS.control.footerMoreShowControlsChange, !!this._footerMoreControl, (_this__footerMoreControl8 = this._footerMoreControl) == null ? void 0 : (_this__footerMoreControl_list5 = _this__footerMoreControl8.list) == null ? void 0 : _this__footerMoreControl_list5.map(function(item) {
                        return item.key;
                    }));
                    this._displayMore(depth + 1);
                }
            }
        }
    };
    /**
   * 移除事件
   */ _proto._removeEventListener = function _removeEventListener() {
        var _this__fullscreen, // disconnect 而不是 unobserve：unobserve 只是摘掉单个节点，observer 实例本身仍存活，
        // 内部持有的观察列表/回调闭包不会释放；disconnect 会清空全部观察目标并把实例置空。
        // 先 disconnect 再兜底 unobserve，兼容只实现了 unobserve 的旧版清理对象。
        _this__cleanUpResizeObserver_disconnect, _this__cleanUpResizeObserver, _this__cleanUpResizeObserver_unobserve, _this__cleanUpResizeObserver1;
        if (this._isCurrentFullscreen) {
            var // 如果当前处于全屏状态，移除后需要退出全屏
            _this__fullscreen1;
            (_this__fullscreen1 = this._fullscreen) == null ? void 0 : _this__fullscreen1.exitFullscreen();
        }
        (_this__fullscreen = this._fullscreen) == null ? void 0 : _this__fullscreen.destroy();
        this._fullscreen = null;
        this._cleanupOrientation == null ? void 0 : this._cleanupOrientation.call(this);
        this._cleanupOrientation = null;
        (_this__cleanUpResizeObserver = this._cleanUpResizeObserver) == null ? void 0 : (_this__cleanUpResizeObserver_disconnect = _this__cleanUpResizeObserver.disconnect) == null ? void 0 : _this__cleanUpResizeObserver_disconnect.call(_this__cleanUpResizeObserver);
        (_this__cleanUpResizeObserver1 = this._cleanUpResizeObserver) == null ? void 0 : (_this__cleanUpResizeObserver_unobserve = _this__cleanUpResizeObserver1.unobserve) == null ? void 0 : _this__cleanUpResizeObserver_unobserve.call(_this__cleanUpResizeObserver1);
        this._cleanUpResizeObserver = null;
        window.removeEventListener('resize', this._throttleMobileInnerWidthHeight);
        this._throttleMobileInnerWidthHeight = null;
        // dblClickFullscreen
        if (this.options.dblClickFullscreen && !Utils.isMobile) {
            // prettier-ignore
            this.$container.removeEventListener('dblclick', this._onDblClickFullscreen);
        }
    };
    /**
   * 禁用按钮
   * @private
   */ _proto._disabled = function _disabled(disabled) {
        var _this = this;
        if (disabled === void 0) disabled = true;
        PAUSE_DISABLED_BTN.forEach(function(btn) {
            var _this_controls;
            if ((_this_controls = _this.controls) == null ? void 0 : _this_controls["" + btn + "Control"]) {
                _this.controls["" + btn + "Control"].disabled = disabled;
            }
        });
    };
    _proto._onDblClickFullscreen = function _onDblClickFullscreen() {
        if (this.isCurrentFullscreen) {
            this.exitFullscreen();
        } else {
            this.fullscreen();
        }
    };
    // 不要删除 这个很重要
    _proto.resetControl = function resetControl() {
        var _this = this;
        if (this.zooming) {
            if (this.zoom !== 1) this.zoom = 1;
        }
        [
            'ptz',
            'talk',
            'broadcast',
            'record',
            'speed'
        ].forEach(function(key) {
            var _this_controls;
            if ((_this_controls = _this.controls) == null ? void 0 : _this_controls["" + key + "Control"]) {
                var _this_controls_;
                (_this_controls_ = _this.controls["" + key + "Control"]) == null ? void 0 : _this_controls_.reset();
            }
        });
    };
    /**
   * 窗口全屏后旋转 90度判断， 然后设置控件已经旋转 90度， 为了解决控件交互问题
   */ _proto._isRotated = function _isRotated() {
        if (Utils.isMobile) {
            if (this.isCurrentFullscreen && [
                0,
                180
            ].includes(this._orientationAngle)) {
                var _this_controls, _this_controls1;
                // 全屏后 dom 节点旋转了 90度
                if ((_this_controls = this.controls) == null ? void 0 : _this_controls.ptzControl) this.controls.ptzControl.isRotated = true;
                if ((_this_controls1 = this.controls) == null ? void 0 : _this_controls1.zoomControl) this.controls.zoomControl.isRotated = true;
            } else {
                var _this_controls2, _this_controls3;
                if ((_this_controls2 = this.controls) == null ? void 0 : _this_controls2.ptzControl) this.controls.ptzControl.isRotated = false;
                if ((_this_controls3 = this.controls) == null ? void 0 : _this_controls3.zoomControl) this.controls.zoomControl.isRotated = false;
            }
        }
    };
    /**
   * 设置 / 更新存储空间 id（与云录制 spaceId 共用，支持实例化后更新）会同时修改 url 上的 spaceId
   * @param spaceId 存储空间 id（由 {@link getSpaceList} 获取）
   * @since 3.2.0
   */ _proto.setSpaceId = function setSpaceId(spaceId) {
        var _this_urlInfo_searchParams;
        var prevUrl = this._url;
        if (this.urlInfo.recType === 'cloud' && ((_this_urlInfo_searchParams = this.urlInfo.searchParams) == null ? void 0 : _this_urlInfo_searchParams.busType) === '7') {
            this._url = this._url.replace(/spaceId=\d+/, "spaceId=" + spaceId);
        }
        this.options.spaceId = spaceId;
        if (this._url !== prevUrl) {
            this._updateControlsOptions({
                url: this._url
            });
        }
    };
    /**
   * @deprecated 请使用 {@link setSpaceId}，此别名仅作兼容保留
   * @param resultSpaceId 存储空间 id
   */ _proto.setResultSpaceId = function setResultSpaceId(resultSpaceId) {
        this.setSpaceId(resultSpaceId);
    };
    /**
   * 即时云抓拍（设备抓拍图片，支持生命周期）
   * @param options 抓拍参数，`spaceId` 不传时取实例 {@link spaceId}
   * @returns `{ code: 0, data: { picUrl, fileNodeId } }`；失败时 code 非 0（透传服务端 meta.code 或 -1），不会 reject
   * @since 3.2.0
   * @example
   * ```ts
   * await theme.captureCamera({ spaceId: 270328 }) // { code: 0, data: { picUrl, fileNodeId } }
   * ```
   */ _proto.captureCamera = function captureCamera(options) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _captureCamera(this, options)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 创建抓拍计划任务（批量 / 定时）
   * @param options 抓拍计划参数，`spaceId` 不传时取实例 {@link spaceId}
   * @returns `{ code: 0, data: { taskId } }`；失败时 code 非 0，不会 reject
   * @since 3.2.0
   * @example
   * ```ts
   * await theme.createCaptureTask({ spaceId: 270328, captureType: 1, timingPoints: '20260101120000' })
   * ```
   */ _proto.createCaptureTask = function createCaptureTask(options) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _createCaptureTask(this, options)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 查询存储空间列表（默认云抓拍 cloudCapture 空间），供用户选择 spaceId
   * @param options 查询参数 `{ startTime, endTime, lastSpaceId, pageSize, bizTypeList }`
   * @returns `{ code: 0, data: { result, lastId, pageSize, hasNext } }`；失败时 code 非 0，不会 reject
   * @since 3.2.0
   * @example
   * ```ts
   * const res = await theme.getSpaceList();
   * // res.data.result => [{ spaceId, spaceName, bizType, ... }]
   * ```
   */ _proto.getSpaceList = function getSpaceList(options) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getSpaceList(this, options)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    // http（接口实现见 api/_services.ts） --------------------------------------
    /**
   * 构造并派发统一结构的业务事件（接口请求结果、api 调用、取流等通知）
   *
   * 事件载荷为 `{ name, code, msg, type, ...data }`：
   * - `name`：事件名，同时作为第一个参数传给 `emit`
   * - `code`：结果码，`type` 以 `Error` 结尾（`'httpError'` / `'streamError'`）时为 `-1`，其余为 `0`
   * - `msg`：当前语言下的提示文案，由 `i18nKey` 翻译得到；未传 `i18nKey` 时为空串
   * - `type`：事件来源分类，同 `type` 参数
   * - `data` 的字段会展开合并到载荷里（如接口结果 `data`、接口路径 `path`），同名字段会覆盖前面的 `name` / `code` / `msg` / `type`
   *
   * @param name 事件名，如 `EVENTS.http.getDeviceCapacity`
   * @param type 事件来源：`'http'` 接口请求成功、`'httpError'` 接口请求失败、`'api'` 对外 api 调用、
   *   `'stream'` 取流、`'streamError'` 取流失败、`'message'` 提示消息
   * @param data 附加到载荷上的字段，可为空
   * @param i18nKey 多语言 key，用于生成 `msg`
   * @since 3.2.0
   * @example
   * ```ts
   * theme.on(EVENTS.http.sendVoice, ({ code, msg, data, path }) => {
   *   if (code === -1) console.error(msg, path, data);
   * });
   * ```
   */ _proto.builderEvent = function builderEvent(name, type, data, i18nKey) {
        var code = 0;
        if (/Error$/.test(type)) code = -1;
        this.emit == null ? void 0 : this.emit.call(this, name, _extends({
            name: name,
            code: code,
            msg: i18nKey ? this.t == null ? void 0 : this.t.call(this, i18nKey) : '',
            type: type
        }, data || {}));
    };
    /**
   * 获取 ezopen 私有流的 wss 取流地址（含 ECDH 全链路加密判定，见 api/_services.ts `_getEzopenUrlService`）
   * @param url ezopen 地址，默认当前播放地址
   * @returns wss 取流地址；接口返回错误码时为接口原始结果，请求失败为空串，未初始化 services 时为 undefined
   * @since 3.2.0
   */ _proto.getEzopenUrlService = function getEzopenUrlService(url) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getEzopenUrlService(this, url)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取设备能力集 https://open.ys7.com/help/678
   * @since 3.2.0
   */ _proto.getDeviceCapacityService = function getDeviceCapacityService() {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getDeviceCapacityService(this)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取设备信息 https://open.ys7.com/help/672
   * @since 3.2.0
   */ _proto.getDeviceInfoService = function getDeviceInfoService() {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getDeviceInfoService(this)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取设备支持清晰度列表
   * @since 3.2.0
   */ _proto.getDeviceSupportQualityService = function getDeviceSupportQualityService() {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getDeviceSupportQualityService(this)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 查询默认语音列表 https://open.ys7.com/help/1247
   * @param {Object} params 查询参数
   * @param {string} params.voiceName 模糊匹配语音名称（可选）
   * @param {number} params.pageStart 分页起始页，从0开始（可选）
   * @param {number} params.pageSize 分页大小，默认为10，最大为50（可选）
   * @returns {Promise<{data: Array, page: Object}>}
   * @since v3.2.0
   * @example
   * player.queryVoiceList({ pageSize: 20 }).then(res => {
   *   console.log(res.data); // 语音列表
   *   console.log(res.page); // 分页信息
   * });
   */ _proto.queryVoiceListService = function queryVoiceListService() {
        return _async_to_generator(function(params) {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (params === void 0) params = {};
                        return [
                            4,
                            _queryVoiceListService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * @description 临时语音下发（一次性自定义语音下发到设备，不保存到语音列表） https://open.ys7.com/help/1252
   * @param {File | Blob} voiceFile 语音文件，支持wav、mp3、aac格式，最大20M，最长60s
   * @param {number} channelNo 通道号，默认使用播放器配置的通道号（可选）
   * @returns {Promise<{code: number, msg: string}>}
   * @since 3.2.0
   * @example
   * player.sendVoiceOnce(audioFile).then(res => {
   *   console.log('语音下发成功');
   * }).catch(err => {
   *   console.error('语音下发失败', err);
   * });
   */ _proto.sendVoiceOnceService = function sendVoiceOnceService(voiceFile, channelNo) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _sendVoiceOnceService(this, voiceFile, channelNo)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * @description 语音文件下发（指定设备播放已上传的语音文件） https://open.ys7.com/help/1253
   * @param {string} fileUrl 下载音频文件的url（从查询接口返回的url）
   * @param {number=} channelNo 通道号，默认使用播放器配置的通道号（可选）
   * @returns {Promise<{code: number, msg: string}>}
   * @since 3.2.0
   * @example
   * player.sendVoice(fileUrl).then(res => {
   *   console.log('语音下发成功');
   * }).catch(err => {
   *   console.error('语音下发失败', err);
   * });
   */ _proto.sendVoiceService = function sendVoiceService(fileUrl, channelNo) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _sendVoiceService(this, fileUrl, channelNo)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    // 以下接口统一规则：成功 / 失败都派发 EVENTS.http 对应事件，请求异常不向外抛出，返回 undefined（见 api/_services.ts `_request`）
    /**
   * 镜像翻转（需设备报备对应能力集） https://open.ys7.com/help/681
   * @param command 镜像方向：0-上下, 1-左右, 2-中心
   * @since 3.2.0
   */ _proto.postDevicePtzMirrorService = function postDevicePtzMirrorService(command) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _postDevicePtzMirrorService(this, command)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 按月查询录像日历（本地存储、云存储和云录制）
   * - 本地存储 / 云存储 https://open.ys7.com/help/4329
   * - 云录制 https://open.ys7.com/help/2042
   * @param recType 录像类型 -1 云录制 1-云存储，2-本地录像，3-关联录像
   * @param month 查询的月份，格式 yyyy-MM
   * @param spaceId 云录制空间的 spaceId，仅云录制需要
   * @returns 有录像的日期列表，如 `["2025-08-14", "2025-08-16"]`
   * @since 3.2.0
   */ _proto.getRecordMonthService = function getRecordMonthService(recType, month, spaceId) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getRecordMonthService(this, recType, month, spaceId)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取 appKey（用于上报）
   * @since 3.2.0
   */ _proto.getAppKeyService = function getAppKeyService() {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getAppKeyService(this)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取设备的通道信息 https://open.ys7.com/help/1478
   * @since 3.2.0
   */ _proto.getDeviceListService = function getDeviceListService() {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getDeviceListService(this)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 设置设备清晰度（解析档位 + 下发指令，不负责重新取流）
   *
   * 由 `EVENTS.control.definitionChange`（清晰度控件）和 SDK 共用；
   * 需要断流重连的场景由调用方拿到结果后自行处理。
   *
   * @param videoLevel 目标档位，`'auto'` 为客户端自适应，`'pp'` / `'qp'` 为性能 / 画质优先
   * @param options 会话标识与切换前档位，见 {@link SetVideoLevelOptions}
   * @since 3.2.1
   */ _proto._setVideoLevel = function _setVideoLevel1(videoLevel, options) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _setVideoLevel(this, videoLevel, options)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 设置设备视频质量（清晰度） https://open.ys7.com/help/2286
   * @param videoLevel 清晰度等级 0-流畅 1-均衡 2-高清 3-超清 4-极清 5-3K 6-4K
   * @param clientLid 直播取流会话标识（无缝切换用）
   * @param prevVideoLevel 切换前清晰度，用于计算 adaptive 方向
   * @since 3.2.0
   */ _proto.setVideoLevelService = function setVideoLevelService(videoLevel, clientLid, prevVideoLevel) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _setVideoLevelService(this, videoLevel, clientLid, prevVideoLevel)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 查询设备云存储信息 https://open.ys7.com/help/1404
   * @since 3.2.0
   */ _proto.getCloudInfoService = function getCloudInfoService() {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getCloudInfoService(this)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取云录制截图上传地址
   * @param fileName 截图文件名
   * @since 3.2.0
   */ _proto.getCloudUploadUrlService = function getCloudUploadUrlService(fileName) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getCloudUploadUrlService(this, fileName)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取取流备用地址
   * @returns `[地址个数, 接口原始 data, 归一化后的地址列表]`
   * @since 3.2.0
   */ _proto.getStreamAddressListService = function getStreamAddressListService() {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getStreamAddressListService(this)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取云录制回放片段 https://open.ys7.com/help/2043
   * @param params 查询参数
   * @param params.begin 开始时间，格式 `YYYY-MM-DD HH:mm:ss`，不允许跨天，内部会自动转化为接口的 startTime
   * @param params.end 结束时间，格式 `YYYY-MM-DD HH:mm:ss`，不允许跨天，内部会自动转化为接口的 endTime
   * @param params.spaceId 云录制空间 ID
   * @returns 回放片段列表（时间单位：秒）
   * @since 3.2.0
   */ _proto.getCloudRecordTimesService = function getCloudRecordTimesService(params) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getCloudRecordTimesService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取云存储回放片段 https://open.ys7.com/help/1422
   * @param params 查询参数
   * @param params.begin 开始时间（毫秒时间戳），内部会自动转化为接口的 startTime
   * @param params.end 结束时间（毫秒时间戳），内部会自动转化为接口的 endTime
   * @returns 回放片段列表（时间单位：秒，已处理时区）
   * @since 3.2.0
   */ _proto.getCloudTimesService = function getCloudTimesService(params) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getCloudTimesService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取本地回放片段 https://open.ys7.com/help/3922
   * @param params 查询参数；custom 版本与云存储共用 /api/lapp/video/by/time，按 {@link EzvizFetchCloudRecParams} 传参
   * @param params.begin 开始时间（秒级时间戳），开始结束时间需在同一天，内部会自动转化为接口的 startTime
   * @param params.end 结束时间（秒级时间戳），内部会自动转化为接口的 endTime
   * @param params.streamType 主子码流，仅本地回放支持 （3.2.0 开始支持）
   * @returns 回放片段列表（时间单位：秒，已处理时区）
   * @since 3.2.0
   */ _proto.getLocalRecTimesService = function getLocalRecTimesService(params) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getLocalRecTimesService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 按设备获取告警消息列表 https://open.ys7.com/help/987
   * @since 3.2.0
   */ _proto.getAlarmListService = function getAlarmListService() {
        return _async_to_generator(function(params) {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (params === void 0) params = {};
                        return [
                            4,
                            _getAlarmListService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * 即时云抓拍 https://open.ys7.com/help/5235
   * @since 3.2.0
   */ _proto.captureSaveService = function captureSaveService(params) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _captureSaveService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 创建抓图任务（批量 / 定时抓拍计划） https://open.ys7.com/help/1390
   * @since 3.2.0
   */ _proto.createCaptureTaskService = function createCaptureTaskService(params) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _createCaptureTaskService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 查询存储空间列表 https://open.ys7.com/help/5230
   * @since 3.2.0
   */ _proto.getSpaceListService = function getSpaceListService() {
        return _async_to_generator(function(params) {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (params === void 0) params = {};
                        return [
                            4,
                            _getSpaceListService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * 获取播放地址 https://open.ys7.com/help/1414
   * @param params 请求参数，均可选，不传时默认取自当前播放地址 / 播放器配置
   * @param params.begin 回放开始时间，支持时间字符串和时间戳，默认取当前播放地址的 begin，内部会自动转化为接口的 startTime
   * @param params.end 回放结束时间，支持时间字符串和时间戳，默认取当前播放地址的 end，内部会自动转化为接口的 stopTime
   * @param params.playbackSpeed 回放倍速，默认取当前播放地址的 playbackSpeed
   * @param params.protocol 流播放协议：1-ezopen，2-hls，3-rtmp，4-flv，5-ll-hls，默认 5
   * @param params.type 地址类型：1-预览，2-本地录像回放，3-云存储录像回放，默认按当前播放地址判断
   * @param params.quality 视频清晰度：1-高清（主码流），2-流畅（子码流）
   * @param params.expireTime 过期时长（秒），默认按当前播放地址的 expire 计算剩余时长
   * @returns 接口原始返回 `{ code, msg, data: { id, url, expireTime } }`
   * @since 3.2.0
   * @example
   * ```typescript
   * const res = await theme.getAddressService({ begin: '20260804000000', playbackSpeed: 2 });
   * ```
   */ _proto.getAddressService = function getAddressService() {
        return _async_to_generator(function(params) {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        if (params === void 0) params = {};
                        return [
                            4,
                            _getAddressService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).apply(this, arguments);
    };
    /**
   * 获取 CDN 加速直播地址（有效期为当天 00:00:00 - 23:59:59）
   * @param params 请求参数，`appName` 必填，见 {@link EzvizFetchCDNAddressParams}
   * @returns 接口原始返回 `{ meta, data: { cdnUrl } }`
   * @since 3.2.0
   */ _proto.getCDNLiveAddressService = function getCDNLiveAddressService(params) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getCDNLiveAddressService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 获取 CDN 加速回放地址（有效期为当天 00:00:00 - 23:59:59）
   * @param params 请求参数，`appName` / `begin` / `end` 必填，见 {@link EzvizFetchCDNRecordAddressParams}
   * @returns 接口原始返回 `{ meta, data: { cdnUrl } }`
   * @since 3.2.0
   */ _proto.getCDNRecordAddressService = function getCDNRecordAddressService(params) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getCDNRecordAddressService(this, params)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    /**
   * 查询直播间断流信息（仅萤石直播间地址）
   * @param streamId 直播间流 ID，即播放地址里的 `sid`
   * @returns 接口原始返回 `{ meta, data: { intrCode } }`
   * @since 3.2.0
   */ _proto.getStreamInterruptInfoService = function getStreamInterruptInfoService(streamId) {
        return _async_to_generator(function() {
            return _ts_generator(this, function(_state) {
                switch(_state.label){
                    case 0:
                        return [
                            4,
                            _getStreamInterruptInfoService(this, streamId)
                        ];
                    case 1:
                        return [
                            2,
                            _state.sent()
                        ];
                }
            });
        }).call(this);
    };
    // 更新 service 配置 @since 3.2.0
    _proto._updateServicesOptions = function _updateServicesOptions(options) {
        var _this_services_updateOptions, _this_services;
        (_this_services = this.services) == null ? void 0 : (_this_services_updateOptions = _this_services.updateOptions) == null ? void 0 : _this_services_updateOptions.call(_this_services, options);
        this._updateControlsOptions(options);
    };
    /**
   * 遍历所有控件并更新配置
   *
   * 播放地址、鉴权信息等运行期配置变化后调用：把 `options` 与当前由播放地址派生的
   * `url` / `urlInfo` / `playType` / `deviceSerial` / `channelNo` 以及最新的 `props` 快照
   * 组装成增量配置，逐个分发给控件（控件按需覆盖 `updateOptions`）。
   * @param options 发生变化的配置项（`ServicesOptions` 的字段或控件配置增量）
   */ _proto._updateControlsOptions = function _updateControlsOptions(options) {
        if (options === void 0) options = {};
        var _options_url, _options_urlInfo, _options_playType;
        var controls = this.controls || {};
        var url = (_options_url = options.url) != null ? _options_url : this.url;
        var urlInfo = (_options_urlInfo = options.urlInfo) != null ? _options_urlInfo : url === this.url ? this.urlInfo : url ? utilsTools.parseEzopenUrl(url) : {};
        var playType = (_options_playType = options.playType) != null ? _options_playType : url === this.url ? this.playType : this._resolvePlayType(url);
        var parsedInfo = urlInfo;
        var props = _getThemeProps(this, {
            url: url,
            urlInfo: urlInfo,
            playType: playType
        });
        var patch = _extends({}, options, {
            url: url,
            urlInfo: urlInfo,
            playType: playType,
            deviceSerial: parsedInfo == null ? void 0 : parsedInfo.deviceSerial,
            channelNo: parsedInfo == null ? void 0 : parsedInfo.channelNo,
            props: props,
            sdkType: this.options.sdkType
        });
        if (patch.env === undefined && this.options.env !== undefined) {
            patch.env = this.options.env;
        }
        Object.values(controls).forEach(function(control) {
            if (!control) return;
            var updateOptions = control.updateOptions;
            if (typeof updateOptions === 'function') {
                updateOptions.call(control, _extends({}, patch));
            }
        });
    };
    _create_class(Theme, [
        {
            key: "url",
            get: function get() {
                return this._url;
            },
            set: function set(url) {
                if (this._url !== url) {
                    var _this_options;
                    // 注意：URLSearchParams.get() 缺失时返回 null 而不是 undefined，必须用 has() 判断；
                    // 只在确实需要补参数时才重新序列化 url，避免无谓地改写原始地址的编码
                    if (this.isEzopen && this.isEzvizPlaybackUrl(url) && /\d+/.test(((_this_options = this.options) == null ? void 0 : _this_options.timeZone) + '')) {
                        var urlObj = new URL(url);
                        if (!urlObj.searchParams.has('timeZone')) {
                            urlObj.searchParams.set('timeZone', this.options.timeZone + '');
                            url = urlObj.toString();
                        }
                    }
                    // spaceId 只对云录制（busType=7）有意义，其他回放类型不追加
                    if (this.isEzopen && this.isEzvizPlaybackUrl(url) && this.options.spaceId) {
                        var urlObj1 = new URL(url);
                        if (urlObj1.searchParams.get('busType') === '7' && !urlObj1.searchParams.has('spaceId')) {
                            urlObj1.searchParams.set('spaceId', this.options.spaceId + '');
                            url = urlObj1.toString();
                        }
                    }
                    this._url = url;
                    this._updateServicesOptions({
                        url: url
                    });
                }
            }
        },
        {
            key: "urlInfo",
            get: /**
   * url 信息 播放地址信息
   */ function get() {
                if (this._url) {
                    return utilsTools.parseEzopenUrl(this._url);
                }
                return {};
            }
        },
        {
            key: "currentStreamTypeIn",
            get: /**
   * 主子码流 1 | 2
   */ function get() {
                var _this_urlInfo;
                return (_this_urlInfo = this.urlInfo) == null ? void 0 : _this_urlInfo.streamTypeIn;
            }
        },
        {
            key: "playType",
            get: /**
   * 当前播放类型，由播放地址解析得出
   *
   * 取值 `'live' | 'rec' | 'cloudRec' | 'cloudRecord'`，无法判定时为空字符串 `''`。
   *
   * 与 {@link recType} 的关系：`recType` 只覆盖三种回放，直播时为空串；
   * 本 getter 把直播也纳入同一个枚举，作为「当前播放类型」的统一出口。
   *
   * @remarks 空串表示无法从地址判定（如 rtmp、webrtc、地址未设置）。
   * 此时控件支持性校验会整体跳过，避免对判不出类型的地址误报。
   * @since 3.1.7
   * ```ts
   * theme.playType // 'cloudRec'
   * ```
   */ function get() {
                return this._resolvePlayType(this._url);
            }
        },
        {
            key: "isEzvizLive",
            get: /** 萤石直播 */ function get() {
                return this.playType === 'live';
            }
        },
        {
            key: "isLocalRec",
            get: /** 萤石本地存储 */ function get() {
                return this.playType === 'rec';
            }
        },
        {
            key: "isCloudRec",
            get: /** 萤石云存储 */ function get() {
                return this.playType === 'cloudRec';
            }
        },
        {
            key: "isCloudRecord",
            get: /** 萤石云录制 */ function get() {
                return this.playType === 'cloudRecord';
            }
        },
        {
            key: "width",
            get: /**
   * 容器的宽(单位 px)
   * ```ts
   * theme.width // number
   * ```
   */ function get() {
                return this._width;
            }
        },
        {
            key: "height",
            get: /**
   * 容器的高(单位 px)
   * ```ts
   * theme.height // number
   * ```
   */ function get() {
                return this._height;
            }
        },
        {
            key: "videoInfo",
            get: /**
   * 视频信息
   * @version 3.1.2
   * ```ts
   * theme.videoInfo // ThemeVideoInfo
   * ```
   */ function get() {
                return this._videoInfo || {};
            },
            set: function set(info) {
                this._videoInfo = info;
            }
        },
        {
            key: "videoWidth",
            get: /**
   * 视频分辨率 宽
   *
   * @version 3.1.2
   *
   * ```ts
   * theme.videoWidth // number
   * ```
   */ function get() {
                return this._videoInfo.width || 0;
            }
        },
        {
            key: "videoHeight",
            get: /**
   * 视频分辨率 高
   * @version 3.1.2
   */ function get() {
                return this._videoInfo.height || 0;
            }
        },
        {
            key: "playing",
            get: /**
   * 当前播放状态
   * ```ts
   * theme.playing // boolean
   * ```
   */ function get() {
                return this._playing;
            },
            set: /**
   * 播放状态
   * ```ts
   * // 事件监听
   * theme.on(Theme.EVENTS.play, (playing: boolean) => {})
   * ```
   */ function set(playing) {
                var _this = this;
                if (this._playing !== playing) {
                    var _this_controls, _this__pauseControl_show, _this__pauseControl;
                    this._playing = playing;
                    if (!playing) {
                        this.loading = false;
                        [
                            'ptz',
                            'talk',
                            'broadcast',
                            'record'
                        ].forEach(function(key) {
                            var _this_controls;
                            if ((_this_controls = _this.controls) == null ? void 0 : _this_controls["" + key + "Control"]) {
                                var _this_controls_;
                                (_this_controls_ = _this.controls["" + key + "Control"]) == null ? void 0 : _this_controls_.reset();
                            }
                        });
                        this._disabled(true);
                    }
                    this.emit(EVENTS.play, playing);
                    if ((_this_controls = this.controls) == null ? void 0 : _this_controls.playControl) {
                        if (this.controls.playControl.playing !== playing) {
                            var _this_controls1;
                            (_this_controls1 = this.controls) == null ? void 0 : _this_controls1.playControl.emit(EVENTS.play, playing);
                        }
                    }
                    (_this__pauseControl = this._pauseControl) == null ? void 0 : (_this__pauseControl_show = _this__pauseControl.show) == null ? void 0 : _this__pauseControl_show.call(_this__pauseControl, playing);
                }
                if (this._playing) {
                    var _this_messageControl;
                    (_this_messageControl = this.messageControl) == null ? void 0 : _this_messageControl.hide();
                }
                if (!this._playing) {
                    var _this__interactiveResult_clearTimeout, _this__interactiveResult;
                    (_this__interactiveResult = this._interactiveResult) == null ? void 0 : (_this__interactiveResult_clearTimeout = _this__interactiveResult.clearTimeout) == null ? void 0 : _this__interactiveResult_clearTimeout.call(_this__interactiveResult);
                } else {
                    var _this__interactiveResult_setTimeoutShow, _this__interactiveResult1;
                    (_this__interactiveResult1 = this._interactiveResult) == null ? void 0 : (_this__interactiveResult_setTimeoutShow = _this__interactiveResult1.setTimeoutShow) == null ? void 0 : _this__interactiveResult_setTimeoutShow.call(_this__interactiveResult1);
                }
            }
        },
        {
            key: "loading",
            get: /**
   * 加载中
   * ```ts
   * theme.loading // boolean
   * ```
   */ function get() {
                return this._loading;
            },
            set: /**
   * 加载状态
   * ```ts
   * // 事件监听
   * theme.on(Theme.EVENTS.loading, (loading: boolean) => {})
   * ```
   */ function set(loading) {
                if (loading) {
                    var _this__loadingControl;
                    (_this__loadingControl = this._loadingControl) == null ? void 0 : _this__loadingControl.show();
                } else {
                    var _this__loadingControl1;
                    (_this__loadingControl1 = this._loadingControl) == null ? void 0 : _this__loadingControl1.hide();
                }
                if (this._loading !== loading) {
                    this._loading = loading;
                    this.emit(EVENTS.loading, loading);
                }
            }
        },
        {
            key: "volume",
            get: /**
   * 音量值
   */ function get() {
                return this._volume;
            },
            set: /**
   * 音量值
   * ```ts
   * // 事件监听
   * theme.on(Theme.EVENTS.volumechange, (volume: number, muted: boolean) => {})
   * ```
   */ function set(volume) {
                if (volume >= 0 && volume <= 1) {
                    if (this._volume !== volume) {
                        var _this_controls;
                        this._volume = volume;
                        this.emit(EVENTS.volumechange, volume, this._muted);
                        // prettier-ignore
                        if ((_this_controls = this.controls) == null ? void 0 : _this_controls.volumeControl) {
                            var _this_controls_volumeControl, _this_controls1;
                            // 防止多次触发
                            if (((_this_controls1 = this.controls) == null ? void 0 : (_this_controls_volumeControl = _this_controls1.volumeControl) == null ? void 0 : _this_controls_volumeControl.volume) !== volume) {
                                // prettier-ignore
                                this.controls.volumeControl.emit(EVENTS.volumechange, volume, this._muted);
                            }
                        }
                    }
                }
            }
        },
        {
            key: "muted",
            get: /**
   * 静音
   *
   */ function get() {
                return this._muted;
            },
            set: /**
   * 静音
   * @example
   * ```ts
   * // 事件监听
   * theme.on(Theme.EVENTS.volumechange, (volume: number, muted: boolean) => {})
   * ```
   */ function set(muted) {
                if (this._muted !== muted) {
                    var _this_controls;
                    this._muted = muted;
                    this.emit(EVENTS.volumechange, this._volume, this._muted);
                    // 防止多次触发
                    // prettier-ignore
                    if ((_this_controls = this.controls) == null ? void 0 : _this_controls.volumeControl) {
                        var _this_controls_volumeControl, _this_controls1;
                        if (((_this_controls1 = this.controls) == null ? void 0 : (_this_controls_volumeControl = _this_controls1.volumeControl) == null ? void 0 : _this_controls_volumeControl.muted) !== muted) {
                            // prettier-ignore
                            this.controls.volumeControl.emit(EVENTS.volumechange, this._volume, muted);
                        }
                    }
                }
            }
        },
        {
            key: "zooming",
            get: /**
   * 是否在缩放中
   */ function get() {
                return this._zooming;
            },
            set: /**
   * 是否在缩放中
   */ function set(zooming) {
                if (this._zooming !== zooming) {
                    this._zooming = zooming;
                    this.emit(EVENTS.zoomingChange, zooming);
                    if (this.zoomUtil) {
                        if (zooming) {
                            var _this_zoomUtil_setUpEventListeners, _this_zoomUtil, _this_zoomUtil_setAllowZoom, _this_zoomUtil1;
                            (_this_zoomUtil = this.zoomUtil) == null ? void 0 : (_this_zoomUtil_setUpEventListeners = _this_zoomUtil.setUpEventListeners) == null ? void 0 : _this_zoomUtil_setUpEventListeners.call(_this_zoomUtil);
                            (_this_zoomUtil1 = this.zoomUtil) == null ? void 0 : (_this_zoomUtil_setAllowZoom = _this_zoomUtil1.setAllowZoom) == null ? void 0 : _this_zoomUtil_setAllowZoom.call(_this_zoomUtil1, true);
                        } else {
                            var _this_zoomUtil_reset, _this_zoomUtil2, _this_zoomUtil_removeEventListeners, _this_zoomUtil3, _this_zoomUtil_setAllowZoom1, _this_zoomUtil4;
                            (_this_zoomUtil2 = this.zoomUtil) == null ? void 0 : (_this_zoomUtil_reset = _this_zoomUtil2.reset) == null ? void 0 : _this_zoomUtil_reset.call(_this_zoomUtil2);
                            (_this_zoomUtil3 = this.zoomUtil) == null ? void 0 : (_this_zoomUtil_removeEventListeners = _this_zoomUtil3.removeEventListeners) == null ? void 0 : _this_zoomUtil_removeEventListeners.call(_this_zoomUtil3);
                            (_this_zoomUtil4 = this.zoomUtil) == null ? void 0 : (_this_zoomUtil_setAllowZoom1 = _this_zoomUtil4.setAllowZoom) == null ? void 0 : _this_zoomUtil_setAllowZoom1.call(_this_zoomUtil4, false);
                        }
                    }
                }
            }
        },
        {
            key: "zoom",
            get: /**
   * 电子放大倍数， 仅 ezopen 支持
   * @since 0.0.1
   * @example
   * ```ts
   * theme.zoom // 放大倍数
   * // 事件监听
   * theme.on(Theme.EVENTS.zoom, (zoom: number) => {})
   * ```
   */ function get() {
                return this._zoom;
            },
            set: /**
   * 电子放大倍数，最多保留一位小数 (需要 zooming = true 才能进行缩放)
   * @example
   * ```ts
   * theme.zoom = 2 // 放大倍数
   * theme.zoom = 2.5 // 放大倍数
   * // 事件监听
   * theme.on(Theme.EVENTS.zoomChange, (zoom: number) => {})
   * ```
   */ function set(zoom) {
                var _ref;
                var _this_options_zoomOptions;
                if (!this._zooming) {
                    var _this_messageControl_info, _this_messageControl, _this_logger;
                    (_this_messageControl = this.messageControl) == null ? void 0 : (_this_messageControl_info = _this_messageControl.info) == null ? void 0 : _this_messageControl_info.call(_this_messageControl, this.i18n.t('ZOOM_NOT_ENABLED'));
                    (_this_logger = this.logger) == null ? void 0 : _this_logger.warn(this.i18n.t('ZOOM_NOT_ENABLED'));
                    return;
                }
                zoom = +zoom.toFixed(1);
                var ZOOM_MAX = (_ref = (_this_options_zoomOptions = this.options.zoomOptions) == null ? void 0 : _this_options_zoomOptions.max) != null ? _ref : ZOOM_DEFAULT_OPTIONS.max;
                if (zoom > ZOOM_MAX) {
                    var _this_messageControl_info1, _this_messageControl1, _this_logger1;
                    (_this_messageControl1 = this.messageControl) == null ? void 0 : (_this_messageControl_info1 = _this_messageControl1.info) == null ? void 0 : _this_messageControl_info1.call(_this_messageControl1, this.i18n.t('ZOOM_LIMIT_MAX', {
                        zoom: ZOOM_MAX
                    }));
                    (_this_logger1 = this.logger) == null ? void 0 : _this_logger1.warn(this.i18n.t('ZOOM_LIMIT_MAX', {
                        zoom: ZOOM_MAX
                    }));
                    return;
                }
                if (zoom < 1) {
                    var _this_messageControl_info2, _this_messageControl2, _this_logger2;
                    (_this_messageControl2 = this.messageControl) == null ? void 0 : (_this_messageControl_info2 = _this_messageControl2.info) == null ? void 0 : _this_messageControl_info2.call(_this_messageControl2, this.i18n.t('ZOOM_LIMIT_MIN', {
                        zoom: '1'
                    }));
                    (_this_logger2 = this.logger) == null ? void 0 : _this_logger2.warn(this.i18n.t('ZOOM_LIMIT_MIN', {
                        zoom: '1'
                    }));
                    return;
                }
                if (zoom === ZOOM_MAX) {
                    var _this_messageControl_info3, _this_messageControl3;
                    (_this_messageControl3 = this.messageControl) == null ? void 0 : (_this_messageControl_info3 = _this_messageControl3.info) == null ? void 0 : _this_messageControl_info3.call(_this_messageControl3, this.i18n.t('ZOOM_ADD_MAX', {
                        zoom: ZOOM_MAX
                    }));
                } else if (zoom === 1) {
                    var _this_messageControl_info4, _this_messageControl4;
                    (_this_messageControl4 = this.messageControl) == null ? void 0 : (_this_messageControl_info4 = _this_messageControl4.info) == null ? void 0 : _this_messageControl_info4.call(_this_messageControl4, this.i18n.t('ZOOM_SUB_MIN', {
                        zoom: 1
                    }));
                }
                if (zoom !== this._zoom) {
                    var _this_zoomUtil_setZoom, _this_zoomUtil, _this;
                    this._zoom = zoom;
                    this.emit(EVENTS.zoomChange, zoom);
                    (_this = this) == null ? void 0 : (_this_zoomUtil = _this.zoomUtil) == null ? void 0 : (_this_zoomUtil_setZoom = _this_zoomUtil.setZoom) == null ? void 0 : _this_zoomUtil_setZoom.call(_this_zoomUtil, zoom);
                }
            }
        },
        {
            key: "talking",
            get: /**
   * 对讲中
   */ function get() {
                return this._talking;
            }
        },
        {
            key: "AIChat",
            get: /**
   * AI 对话面板实例
   *
   * 面板由 `aiChatControl` 懒创建（首次打开 / 调用面板方法时才实例化），
   * 未创建过时为 `null`。SDK / 业务方通常只需监听 `EVENTS.aiMessageSent` 等事件，
   * 需要直接操作面板（如追加消息）时再取本属性。
   *
   * @since 3.2.1
   */ function get() {
                var _ref;
                var _this_controls_aiChatControl, _this_controls;
                return (_ref = (_this_controls = this.controls) == null ? void 0 : (_this_controls_aiChatControl = _this_controls.aiChatControl) == null ? void 0 : _this_controls_aiChatControl.panel) != null ? _ref : null;
            }
        },
        {
            key: "speed",
            get: function get() {
                return +this._speed;
            },
            set: /**
   * 倍速
   */ function set(speed) {
                speed = +speed;
                if (speed !== +this._speed) {
                    this._speed = speed;
                    this.emit(EVENTS.speedChange, speed);
                }
            }
        },
        {
            key: "talkGain",
            get: /**
   * 对讲增益(音量)， 仅 ezopen 支持
   *
   * {@link https://mdn.org.cn/en-US/docs/Web/API/Web_Audio_API/Using_Web_Audio_API}
   *
   * @since 0.0.1
   * @example
   * ```ts
   * theme.talkGain // 对讲音量
   * // 事件监听 event
   * theme.on(Theme.EVENTS.talk, (gain: number) => {})
   * ```
   */ function get() {
                var _this_controls_talkControl, _this_controls;
                if ((_this_controls = this.controls) == null ? void 0 : (_this_controls_talkControl = _this_controls.talkControl) == null ? void 0 : _this_controls_talkControl.active) {
                    var _this_controls1;
                    return ((_this_controls1 = this.controls) == null ? void 0 : _this_controls1.talkControl).value;
                }
                return null;
            }
        },
        {
            key: "recording",
            get: /**
   * 录制中， 仅 ezopen 支持
   * @since 0.0.1
   */ function get() {
                return this._recording;
            }
        },
        {
            key: "ptzing",
            get: /**
   * 云台开启中
   */ function get() {
                var _this_controls_ptzControl, _this_controls;
                return (_this_controls = this.controls) == null ? void 0 : (_this_controls_ptzControl = _this_controls.ptzControl) == null ? void 0 : _this_controls_ptzControl.active;
            }
        },
        {
            key: "videoLevelAuto",
            get: /**
   * 清晰度自动
   */ function get() {
                return this._videoLevelAuto;
            }
        },
        {
            key: "currentVideoLevel",
            get: /**
   * 当前清晰度
   */ function get() {
                return this._currentVideoLevel;
            }
        },
        {
            key: "isCurrentFullscreen",
            get: /**
   * 当前容器的全屏状态  true: 全屏， false: 非全屏 ， 如果想获取当前浏览器是否全屏，请使用 document.fullscreenElement 判断
   * @since 0.0.1
   * @example
   * ```ts
   * theme.isCurrentFullscreen // 当前容器的全屏状态
   * ```
   */ function get() {
                return this._isCurrentFullscreen;
            }
        },
        {
            key: "orientationAngle",
            get: /**
   * 屏幕旋转角度(0 | 90 | 180 | 270)
   * @example
   * ```ts
   * theme.orientationAngle // 0 | 90 | 180 | 270
   * // 事件监听
   * theme.on(Theme.EVENTS.orientationChange, (angle: 0 | 90 | 180 | 270) => {})
   * ```
   */ function get() {
                return this._orientationAngle;
            }
        },
        {
            key: "hasHeaderMoreControl",
            get: /**
   * 主题Header中展示更多按钮控件
   * @since 0.0.1
   * @example
   * ```ts
   * theme.hasHeaderMoreControl // boolean
   * ```
   */ function get() {
                return !!this._headerMoreControl;
            }
        },
        {
            key: "hasFooterMoreControl",
            get: /**
   * 主题Footer中展示更多按钮控件
   * @since 0.0.1
   * @example
   * ```ts
   * theme.hasFooterMoreControl // boolean
   * ```
   */ function get() {
                return !!this._footerMoreControl;
            }
        },
        {
            key: "isEzopen",
            get: /**
   * 私有流地址
   */ function get() {
                // 私有流地址（协议名大小写不敏感，与 ezuikit-js 的 _isEzopen 保持一致）
                return /^ezopen:\/\//i.test(this._url);
            }
        },
        {
            key: "isEzviz",
            get: /**
   * 判断播放地址是萤石的播放地址
   * @since 3.2.0
   */ function get() {
                if (this.options.isEzviz) return true;
                return this.isEzvizUrl();
            // try {
            //   const path = this._url.split('?')?.[0];
            //   const queryStr = this._url.split('?')?.[1];
            //   const lastPath = path.split('/')?.[path.split('/').length - 1];
            //   // ezopen://open.ys7.com/BC7799091/1.rec
            //   // rtmp://rtmp05open.ys7.com:1935/v3/openpb/BC7799091_1_1
            //   // https://open.ys7.com/v3/openpb/llhls/BC7799091_1_1.m3u8
            //   // https://rtmp05open.ys7.com:9188/v3/openpb/BC7799091_1_1.flv
            //   // https://host:2001/live?dev=D08197169&chn=1&ss=token&stream=1
            //   if (
            //     // 私有流地址
            //     /^ezopen:\/\//.test(path) ||
            //     // 标准流地址
            //     // 海外回放 https://test-ali-live.ys7.com/400e03b1738a484685f1bc2359fa141c_live/439ee62f0749a11f24595f35137b50af-BA0844510_1_1.flv?auth_key=1804485786-0-0-043eb3c148737c0f007a63e3e07243e6&begin=20250317190802&end=20250317231056&rec=local&v=1&vc=3
            //     ((path.includes('/openlive/') || path.includes('/openpb/') || (queryStr.includes('v=1') && (queryStr.includes('rec=local') || queryStr.includes('rec=cloud')))) && /[a-zA-Z0-9:]+_\d+_\d+/.test(lastPath)) ||
            //     // webtransport 取流
            //     (isHttp(this._url) && queryStr && /dev=[a-zA-Z0-9:]+/.test(queryStr) && /chn=\d+/.test(queryStr) && /stream=\d+/.test(queryStr) && queryStr.includes('ssn='))
            //   ) {
            //     return true;
            //   }
            //   return false;
            // } catch (error) {
            //   return false;
            // }
            }
        },
        {
            key: "deviceCapacity",
            get: /**
   * 设备能力集，字段见 {@link EzvizDeviceCapacity}；未查询到能力集时为空对象，按「不支持」处理， 需要
   * @since 3.2.0
   */ function get() {
                var _this_services, _this, _this_services1;
                return ((_this = ((_this_services1 = this.services) == null ? void 0 : _this_services1.deviceCapacity) || {}) == null ? void 0 : _this[(_this_services = this.services) == null ? void 0 : _this_services.getKeyName]) || {};
            }
        },
        {
            key: "supportLocalRecordStreamType",
            get: /**
   * 是否支持主子码流切换（本地回放），默认 false。
   * 由 SDK 层通过 `EVENTS.supportLocalRecordStreamType` 事件设置；为 true 且当前是本地回放时才展示码流切换控件。
   */ function get() {
                var _this_deviceCapacity;
                return ((_this_deviceCapacity = this.deviceCapacity) == null ? void 0 : _this_deviceCapacity.support_record_stream_type) + '' === '1';
            }
        },
        {
            key: "deviceInfo",
            get: /**
   * 设备信息
   * @since 3.2.0
   */ function get() {
                var _this_services, _this, _this_services1;
                return ((_this = ((_this_services1 = this.services) == null ? void 0 : _this_services1.deviceInfo) || {}) == null ? void 0 : _this[(_this_services = this.services) == null ? void 0 : _this_services.getKeyName]) || {};
            }
        },
        {
            key: "videoLevelList",
            get: /**
   * 设备支持的清晰度列表, 如果外部传入默认使用传入的值， 不支持动态设置清晰度列表
   * @since 3.2.0
   */ function get() {
                var _this_services, _this, _this_services1;
                // 自定义的也已经存储在 services 中了
                return ((_this = ((_this_services1 = this.services) == null ? void 0 : _this_services1.videoLevelList) || {}) == null ? void 0 : _this[(_this_services = this.services) == null ? void 0 : _this_services.getKeyName]) || [];
            }
        },
        {
            key: "support3DZoom",
            get: /** 支持3D定位功能 （仅直播支持判断）@since 3.2.0 */ function get() {
                var _this_deviceCapacity;
                return ((_this_deviceCapacity = this.deviceCapacity) == null ? void 0 : _this_deviceCapacity.support_3d_position) === '1' && utilsTools.isEzvizLiveUrl(this.url);
            }
        },
        {
            key: "use3DZoom",
            get: /**
   * 是否开启3D定位功能 （仅直播支持判断）
   * @since 3.2.0
   */ function get() {
                return this.support3DZoom && this.options.use3DZoom;
            }
        },
        {
            key: "spaceId",
            get: // ------------------------------------------------------------------------------------------
            /**
   * 萤石云存储空间 id（云录制回放与云抓拍共用）
   *
   * 优先级：`setSpaceId()` 设置的值 > 播放地址中的 spaceId（ezopen 初始化时写入 options） > 初始化参数 `spaceId`
   * @since 3.2.0
   */ function get() {
                var _this_urlInfo_searchParams, _this_urlInfo;
                return ((_this_urlInfo = this.urlInfo) == null ? void 0 : (_this_urlInfo_searchParams = _this_urlInfo.searchParams) == null ? void 0 : _this_urlInfo_searchParams.spaceId) || this.options.spaceId;
            }
        }
    ]);
    return Theme;
}(EventEmitter);
/** 所有私有流的模板 @since 0.0.1 */ Theme.TEMPLATES = TEMPLATES;
/** 事件名称 @since 0.0.1 */ Theme.EVENTS = EVENTS;
/** 语言包 @since 0.0.1 */ Theme.LOCALES = {
    zh: zh,
    en: en
};
/** 版本号 @since 0.0.1 */ Theme.THEME_VERSION = '3.3.0-beta.4';
/** 清晰度 */ Theme.VIDEO_LEVEL_NAME = VIDEO_LEVEL_NAME;

exports.CONTROL_INIT_EVENTS = CONTROL_INIT_EVENTS;
exports.Control = Control;
exports.EVENTS = EVENTS;
exports.Fullscreen = Fullscreen;
exports.Loading = Loading;
exports.Message = Message;
exports.Play = Play;
exports.Poster = Poster;
exports.Rec = Rec;
exports.Theme = Theme;
exports.Utils = Utils;
exports.Volume = Volume;
