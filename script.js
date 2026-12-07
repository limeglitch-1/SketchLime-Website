const STORAGE_KEY = 'sketchlime.project.v1';
const JAVA_KEYWORDS = new Set([
  'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'const',
  'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'final', 'finally', 'float',
  'for', 'goto', 'if', 'implements', 'import', 'instanceof', 'int', 'interface', 'long', 'native',
  'new', 'package', 'private', 'protected', 'public', 'return', 'short', 'static', 'strictfp',
  'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'transient', 'try', 'void',
  'volatile', 'while', 'true', 'false', 'null', '_'
]);
const DEFAULT_STATE = {
  projectName: 'تطبيقي الأول',
  appLabel: 'تطبيقي الأول',
  packageId: 'com.sketchlime.myapp',
  targetPlatform: 'both',
  themeColor: '#00e676',
  components: [
    { id: 'text-1', type: 'text', text: 'أهلاً بك في تطبيقي', color: '#25352a', textStyle: 'title' },
    { id: 'button-1', type: 'button', text: 'اضغط هنا', color: '#00e676', actions: [{ id: 'action-1', type: 'toast', message: 'مرحباً بك في تطبيقي' }] }
  ],
  selectedComponentId: 'button-1',
  eventTargetId: 'button-1',
  zoom: 1
};

function hasSavedProject() {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY));
  } catch (error) {
    window.setTimeout(() => showToast(`تعذر فحص المشروع المحفوظ: ${error.message}`), 0);
    return false;
  }
}

const hadSavedProjectOnLoad = hasSavedProject();
const state = loadProject();
const $ = (selector) => document.querySelector(selector);
const phoneContent = $('#phone-content');
const actionList = $('#action-list');
const toastElement = $('#toast');
const themeStorageKey = 'sketchlime.editor-theme.v1';
let toastTimer;
let saveTimer;
let showComponentProperties = false;
let editorTheme = 'light';

try {
  const savedTheme = localStorage.getItem(themeStorageKey);
  if (savedTheme === 'light' || savedTheme === 'dark') editorTheme = savedTheme;
} catch (error) {
  window.setTimeout(() => showToast(`تعذر قراءة تفضيل المظهر: ${error.message}`), 0);
}
document.documentElement.dataset.theme = editorTheme;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadProject() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return clone(DEFAULT_STATE);
    const parsed = JSON.parse(saved);
    if (!parsed || !Array.isArray(parsed.components) || !parsed.components.every((item) =>
      item && typeof item.id === 'string' && ['text', 'button', 'input'].includes(item.type) && typeof item.text === 'string'
    )) {
      throw new Error('بيانات المشروع المحفوظة غير صالحة.');
    }
    return { ...clone(DEFAULT_STATE), ...parsed };
  } catch (error) {
    window.setTimeout(() => showToast(`تعذر تحميل المشروع المحفوظ: ${error.message}`), 0);
    return clone(DEFAULT_STATE);
  }
}

function scheduleSave() {
  $('#save-state').innerHTML = '<i></i> جارٍ الحفظ';
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveProject, 350);
}

function saveProject() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $('#save-state').innerHTML = '<i></i> محفوظ';
    window.dispatchEvent(new CustomEvent('sketchlime:project-saved', { detail: clone(state) }));
    return true;
  } catch (error) {
    $('#save-state').innerHTML = '<i class="save-error"></i> تعذر الحفظ';
    showToast(`تعذر حفظ المشروع على هذا الجهاز: ${error.message}`);
    return false;
  }
}

function showToast(message) {
  toastElement.textContent = message;
  toastElement.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastElement.classList.remove('is-visible'), 3600);
}

function getComponent(id) {
  return state.components.find((component) => component.id === id);
}

function getSelectedComponent() {
  return getComponent(state.selectedComponentId);
}

function getEventTarget() {
  const component = getComponent(state.eventTargetId);
  return component && component.type === 'button' ? component : state.components.find((item) => item.type === 'button');
}

function platformLabel(platform) {
  return platform === 'android' ? 'Android' : platform === 'ios' ? 'iOS' : 'Android + iOS';
}

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function render() {
  renderPhone();
  renderInspector();
  renderEventTarget();
  renderActions();
  $('#preview-app-name').textContent = state.appLabel || state.projectName;
  $('#project-name').value = state.projectName;
  $('#app-label').value = state.appLabel;
  $('#package-id').value = state.packageId;
  $('#project-package').textContent = state.packageId;
  $('#theme-color').value = state.themeColor;
  $('#theme-color-value').textContent = state.themeColor.toUpperCase();
  $('#target-platform').value = state.targetPlatform || 'both';
  $('#preview-platform').textContent = platformLabel(state.targetPlatform || 'both');
  $('#component-count').textContent = `${state.components.length} مكونات`;
  $('#zoom-label').textContent = `${Math.round(state.zoom * 100)}%`;
  $('#phone-frame').style.setProperty('--phone-scale', state.zoom);
  renderComponentTree();
  document.querySelectorAll('.action-count').forEach((counter) => {
    counter.textContent = String((getEventTarget()?.actions || []).length);
  });
}

function renderPhone() {
  phoneContent.replaceChildren();
  phoneContent.style.setProperty('--project-color', state.themeColor);

  if (state.components.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'phone-empty';
    empty.textContent = 'أضف مكوناً من صندوق الأدوات';
    phoneContent.append(empty);
    return;
  }

  state.components.forEach((component) => {
    let element;
    if (component.type === 'button') {
      element = document.createElement('button');
      element.type = 'button';
      element.className = 'preview-component preview-button';
      element.textContent = component.text;
      element.style.backgroundColor = component.color || state.themeColor;
      element.style.color = textColorFor(component.color || state.themeColor);
      element.addEventListener('click', (event) => {
        event.stopPropagation();
        state.selectedComponentId = component.id;
        state.eventTargetId = component.id;
        showComponentProperties = true;
        runPreviewActions(component);
        render();
        saveProject();
      });
    } else if (component.type === 'input') {
      element = document.createElement('input');
      element.type = 'text';
      element.placeholder = component.text;
      element.value = component.value || '';
      element.className = 'preview-component preview-input';
      element.setAttribute('aria-label', component.text || 'حقل إدخال');
      element.addEventListener('input', () => {
        component.value = element.value;
        scheduleSave();
      });
      element.addEventListener('click', (event) => {
        event.stopPropagation();
        state.selectedComponentId = component.id;
        showComponentProperties = true;
        render();
      });
    } else {
      element = document.createElement('div');
      element.className = `preview-component preview-text${component.textStyle === 'title' ? ' is-title' : ''}`;
      element.style.color = component.color || '#25352a';
      element.textContent = component.text;
      element.addEventListener('click', (event) => {
        event.stopPropagation();
        state.selectedComponentId = component.id;
        showComponentProperties = true;
        render();
      });
    }
    element.dataset.componentId = component.id;
    if (component.id === state.selectedComponentId) element.classList.add('is-selected');
    phoneContent.append(element);
  });
}

function textColorFor(hex) {
  const normalized = hex.replace('#', '');
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155 ? '#092414' : '#f7fff9';
}

function runPreviewActions(button) {
  let changedText = false;
  (button.actions || []).forEach((action) => {
    if (action.type === 'toast') showToast(action.message || 'تم الضغط على الزر');
    if (action.type === 'setText') {
      const target = getComponent(action.targetId);
      if (target && target.type === 'text') {
        target.text = action.text || '';
        changedText = true;
      }
    }
    if (action.type === 'showInput') {
      const target = getComponent(action.targetId);
      if (target && target.type === 'input') showToast(target.value || 'لا يوجد نص في الحقل بعد.');
    }
  });
  if (changedText) scheduleSave();
}

function renderInspector() {
  const selected = getSelectedComponent();
  const showComponent = showComponentProperties && selected;
  $('#project-inspector').hidden = Boolean(showComponent);
  $('#component-inspector').hidden = !showComponent;
  $('#project-inspector').classList.toggle('is-hidden', Boolean(showComponent));
  $('#component-inspector').classList.toggle('is-hidden', !showComponent);
  $('#inspector-title').textContent = showComponent ? 'خصائص العنصر' : 'إعدادات المشروع';
  if (!showComponent) return;

  const typeNames = { text: 'نص', button: 'زر', input: 'حقل إدخال' };
  const typeIcons = { text: 'T', button: '▭', input: '⌨' };
  $('#selected-type').textContent = typeNames[selected.type];
  $('#selected-icon').textContent = typeIcons[selected.type];
  $('#component-text').value = selected.text;
  $('#component-text-style-field').hidden = selected.type !== 'text';
  $('#component-text-style').value = selected.textStyle || 'body';
  $('#component-color-field').hidden = selected.type === 'input';
  $('#component-color').value = selected.color || state.themeColor;
  $('#component-color-value').textContent = (selected.color || state.themeColor).toUpperCase();
}

function renderEventTarget() {
  const select = $('#event-target');
  const buttons = state.components.filter((component) => component.type === 'button');
  select.replaceChildren();
  buttons.forEach((button, index) => {
    const option = document.createElement('option');
    option.value = button.id;
    option.textContent = button.text || `زر ${index + 1}`;
    option.selected = button.id === state.eventTargetId;
    select.append(option);
  });
  select.disabled = buttons.length === 0;
  if (buttons.length === 0) {
    const option = document.createElement('option');
    option.textContent = 'أضف زرّاً أولاً';
    select.append(option);
  }
}

function renderActions() {
  const button = getEventTarget();
  const actions = button ? (button.actions || []) : [];
  actionList.replaceChildren();

  if (!button || actions.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-actions';
    empty.id = 'empty-actions';
    empty.textContent = button ? 'اسحب بلوك أمر من صندوق الأدوات وأفلته هنا' : 'أضف زراً إلى الواجهة لبدء ربط الأوامر';
    actionList.append(empty);
    return;
  }

  actions.forEach((action) => {
    const block = document.createElement('div');
    block.className = `action-block${action.type === 'setText' ? ' set-text-action' : ''}`;
    block.dataset.actionId = action.id;
    block.draggable = true;
    block.addEventListener('dragstart', (event) => {
      event.dataTransfer.setData('application/x-sketchlime-existing-action', action.id);
      event.dataTransfer.effectAllowed = 'move';
    });

    const icon = document.createElement('span');
    icon.className = 'action-symbol';
    icon.textContent = action.type === 'toast' ? '✦' : action.type === 'showInput' ? '⌨' : 'T';
    const fields = document.createElement('div');
    fields.className = 'action-fields';
    const title = document.createElement('strong');
    title.textContent = action.type === 'toast' ? 'اعرض رسالة قصيرة' : action.type === 'showInput' ? 'اعرض قيمة حقل إدخال' : 'غيّر نص العنصر';
    fields.append(title);

    if (action.type === 'toast') {
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 100;
      input.value = action.message || '';
      input.placeholder = 'اكتب الرسالة';
      input.setAttribute('aria-label', 'نص الرسالة');
      input.addEventListener('input', () => {
        action.message = input.value;
        scheduleSave();
      });
      fields.append(input);
    } else if (action.type === 'setText') {
      const texts = state.components.filter((component) => component.type === 'text');
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'العنصر النصي المطلوب تغييره');
      texts.forEach((component) => {
        const option = document.createElement('option');
        option.value = component.id;
        option.textContent = component.text || 'نص بدون محتوى';
        option.selected = action.targetId === component.id;
        select.append(option);
      });
      select.disabled = texts.length === 0;
      select.addEventListener('change', () => {
        action.targetId = select.value;
        scheduleSave();
      });
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 120;
      input.value = action.text || '';
      input.placeholder = texts.length ? 'النص الجديد' : 'أضف مكون نص أولاً';
      input.disabled = texts.length === 0;
      input.setAttribute('aria-label', 'النص الجديد');
      input.addEventListener('input', () => {
        action.text = input.value;
        scheduleSave();
      });
      fields.append(select, input);
    } else {
      const inputs = state.components.filter((component) => component.type === 'input');
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'حقل الإدخال المطلوب عرضه');
      inputs.forEach((component) => {
        const option = document.createElement('option');
        option.value = component.id;
        option.textContent = component.text || 'حقل إدخال';
        option.selected = action.targetId === component.id;
        select.append(option);
      });
      select.disabled = inputs.length === 0;
      select.addEventListener('change', () => {
        action.targetId = select.value;
        scheduleSave();
      });
      const target = getComponent(action.targetId);
      const hint = document.createElement('small');
      hint.textContent = target ? 'سيظهر النص في إشعار عند الضغط.' : 'أضف حقل إدخال أولاً.';
      fields.append(select, hint);
    }

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-action';
    remove.textContent = '×';
    remove.title = 'حذف بلوك الأمر';
    remove.setAttribute('aria-label', 'حذف بلوك الأمر');
    remove.addEventListener('click', () => {
      button.actions = button.actions.filter((item) => item.id !== action.id);
      render();
      scheduleSave();
    });
    block.append(icon, fields, remove);
    actionList.append(block);
  });
}

function renderComponentTree() {
  const tree = $('#component-tree');
  tree.replaceChildren();
  const names = { text: 'Text', button: 'Button', input: 'TextField' };
  const icons = { text: 'T', button: '▭', input: '⌨' };

  if (state.components.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-actions';
    empty.textContent = 'لم تتم إضافة Widgets إلى هذه الشاشة بعد.';
    tree.append(empty);
    return;
  }

  state.components.forEach((component) => {
    const row = document.createElement('div');
    row.className = 'component-row';
    const name = document.createElement('div');
    name.className = 'component-row-name';
    const icon = document.createElement('span');
    icon.textContent = icons[component.type];
    const text = document.createElement('b');
    text.textContent = component.text || names[component.type];
    name.append(icon, text);

    const type = document.createElement('span');
    type.className = 'component-row-type';
    type.textContent = names[component.type];

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = '✎';
    edit.title = 'تحرير المكوّن';
    edit.setAttribute('aria-label', `تحرير ${text.textContent}`);
    edit.addEventListener('click', () => {
      state.selectedComponentId = component.id;
      showComponentProperties = true;
      setView('design-view');
      render();
    });
    row.append(name, type, edit);
    tree.append(row);
  });
}

function addComponent(type) {
  const labels = { text: 'نص جديد', button: 'زر جديد', input: 'اكتب هنا' };
  const component = {
    id: makeId(type),
    type,
    text: labels[type],
    color: type === 'text' ? '#25352a' : state.themeColor,
    ...(type === 'text' ? { textStyle: 'body' } : {}),
    ...(type === 'button' ? { actions: [] } : {})
  };
  state.components.push(component);
  state.selectedComponentId = component.id;
  if (type === 'button') state.eventTargetId = component.id;
  showComponentProperties = true;
  render();
  scheduleSave();
}

function addAction(type) {
  const button = getEventTarget();
  if (!button) {
    showToast('أضف زراً إلى الواجهة قبل ربط الأوامر.');
    return;
  }
  if (!button.actions) button.actions = [];
  const firstText = state.components.find((component) => component.type === 'text');
  const firstInput = state.components.find((component) => component.type === 'input');
  const action = type === 'toast'
    ? { id: makeId('action'), type, message: 'مرحباً بك!' }
    : type === 'setText'
      ? { id: makeId('action'), type, targetId: firstText ? firstText.id : '', text: 'تم التحديث!' }
      : { id: makeId('action'), type, targetId: firstInput ? firstInput.id : '' };
  button.actions.push(action);
  state.eventTargetId = button.id;
  state.selectedComponentId = button.id;
  render();
  scheduleSave();
}

function setPalette(name) {
  const designVisible = name === 'design';
  const logicVisible = name === 'logic';
  $('#design-palette').hidden = !designVisible;
  $('#logic-palette').hidden = !logicVisible;
  $('#design-palette').classList.toggle('is-hidden', !designVisible);
  $('#logic-palette').classList.toggle('is-hidden', !logicVisible);
  $('#palette-mode-label').textContent = designVisible ? 'Flutter Widgets' : logicVisible ? 'Event blocks' : 'Components';
}

function setView(id) {
  document.querySelectorAll('.view-tab').forEach((tab) => {
    const active = tab.dataset.view === id;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.editor-view').forEach((view) => {
    const active = view.id === id;
    view.hidden = !active;
    view.classList.toggle('is-hidden', !active);
  });
  setPalette(id === 'logic-view' ? 'logic' : id === 'component-view' ? 'components' : 'design');
  $('#screen-file-name').textContent = id === 'logic-view' ? 'main.dart · Event' : id === 'component-view' ? 'Widget tree' : 'main.dart';
  $('#bottom-file-name').textContent = id === 'component-view' ? 'Widget tree' : 'main.dart';
}

function dartString(value) {
  const escaped = String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\$/g, '\\$').replace(/\r/g, '\\r').replace(/\n/g, '\\n');
  return `'${escaped}'`;
}

function safePackageId(value) {
  if (!/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(value)) return false;
  return value.split('.').every((part) => !JAVA_KEYWORDS.has(part));
}

function dartIdentifier(component) {
  return `value_${component.id.replace(/[^A-Za-z0-9_]/g, '_')}`;
}

function colorLiteral(value, fallback) {
  return /^#[0-9a-fA-F]{6}$/.test(value || '') ? value.toUpperCase() : fallback;
}

function dartColor(value, fallback) {
  return `const Color(0xFF${colorLiteral(value, fallback).slice(1)})`;
}

function generateDart() {
  const appLabel = state.appLabel.trim() || state.projectName.trim() || 'SketchLime App';
  const lines = [
    "import 'package:flutter/material.dart';",
    '',
    'void main() => runApp(const SketchLimeApp());',
    '',
    'class SketchLimeApp extends StatelessWidget {',
    '  const SketchLimeApp({super.key});',
    '',
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return MaterialApp(',
    '      debugShowCheckedModeBanner: false,',
    `      title: ${dartString(appLabel)},`,
    '      theme: ThemeData(',
    '        useMaterial3: true,',
    '        colorScheme: ColorScheme.fromSeed(',
    `          seedColor: ${dartColor(state.themeColor, '#00E676')},`,
    '        ),',
    '      ),',
    '      darkTheme: ThemeData(',
    '        useMaterial3: true,',
    '        colorScheme: ColorScheme.fromSeed(',
    `          seedColor: ${dartColor(state.themeColor, '#00E676')},`,
    '          brightness: Brightness.dark,',
    '        ),',
    '      ),',
    '      themeMode: ThemeMode.system,',
    '      home: const SketchLimeHome(),',
    '    );',
    '  }',
    '}',
    '',
    'class SketchLimeHome extends StatefulWidget {',
    '  const SketchLimeHome({super.key});',
    '',
    '  @override',
    '  State<SketchLimeHome> createState() => _SketchLimeHomeState();',
    '}',
    '',
    'class _SketchLimeHomeState extends State<SketchLimeHome> {'
  ];

  state.components.filter((component) => component.type === 'text').forEach((component) => {
    lines.push(`  String ${dartIdentifier(component)} = ${dartString(component.text)};`);
  });
  state.components.filter((component) => component.type === 'input').forEach((component) => {
    lines.push(`  final TextEditingController ${dartIdentifier(component)} = TextEditingController();`);
  });

  lines.push(
    '',
    '  @override',
    '  void dispose() {'
  );
  state.components.filter((component) => component.type === 'input').forEach((component) => {
    lines.push(`    ${dartIdentifier(component)}.dispose();`);
  });
  lines.push(
    '    super.dispose();',
    '  }',
    '',
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return Scaffold(',
    `      appBar: AppBar(title: Text(${dartString(appLabel)})),`,
    '      body: SafeArea(',
    '        child: SingleChildScrollView(',
    '          padding: const EdgeInsets.all(20),',
    '          child: Column(',
    '            crossAxisAlignment: CrossAxisAlignment.stretch,',
    '            children: ['
  );

  state.components.forEach((component, index) => {
    const name = dartIdentifier(component);
    if (component.type === 'text') {
      const style = component.textStyle === 'title' ? 'headlineSmall' : 'bodyLarge';
      lines.push(`              Text(${name}, textAlign: TextAlign.center, style: Theme.of(context).textTheme.${style}?.copyWith(color: ${dartColor(component.color, '#25352A')}, fontWeight: ${component.textStyle === 'title' ? 'FontWeight.w700' : 'FontWeight.normal'})),`);
    } else if (component.type === 'button') {
      lines.push('              ElevatedButton(');
      lines.push(`                style: ElevatedButton.styleFrom(backgroundColor: ${dartColor(component.color, state.themeColor)}, foregroundColor: ${dartColor(textColorFor(colorLiteral(component.color, state.themeColor).toLowerCase()), '#092414')}),`);
      lines.push('                onPressed: () {');
      (component.actions || []).forEach((action) => {
        if (action.type === 'toast') {
          lines.push(`                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(${dartString(action.message || '')})));`);
        } else if (action.type === 'setText') {
          const target = getComponent(action.targetId);
          if (target && target.type === 'text') {
            lines.push(`                  setState(() { ${dartIdentifier(target)} = ${dartString(action.text || '')}; });`);
          }
        } else if (action.type === 'showInput') {
          const target = getComponent(action.targetId);
          if (target && target.type === 'input') {
            lines.push(`                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(${dartIdentifier(target)}.text)));`);
          }
        }
      });
      lines.push('                },');
      lines.push(`                child: Text(${dartString(component.text)}),`);
      lines.push('              ),');
    } else if (component.type === 'input') {
      lines.push('              TextField(');
      lines.push(`                controller: ${name},`);
      lines.push(`                decoration: InputDecoration(labelText: ${dartString(component.text)}),`);
      lines.push('              ),');
    }
    if (index < state.components.length - 1) lines.push('              const SizedBox(height: 12),');
  });

  lines.push(
    '            ],',
    '          ),',
    '        ),',
    '      ),',
    '    );',
    '  }',
    '}'
  );
  return lines.join('\n');
}

function flutterProjectName() {
  const lastPackagePart = state.packageId.split('.').pop() || 'app';
  return lastPackagePart.toLowerCase().replace(/[^a-z0-9_]/g, '_');
}

function flutterPubspecName() {
  return flutterProjectName();
}

function createProjectFiles() {
  const appLabel = state.appLabel.trim() || state.projectName.trim() || 'SketchLime App';
  const org = state.packageId.split('.').slice(0, -1).join('.');
  const projectName = flutterProjectName();
  const platforms = state.targetPlatform === 'android' ? 'android' : state.targetPlatform === 'ios' ? 'ios' : 'android,ios';
  const platformTitle = platformLabel(state.targetPlatform);
  const command = `flutter create --org=${org} --project-name=${projectName} --platforms=${platforms} .`;
  const platformBuild = state.targetPlatform === 'android'
    ? 'flutter build apk'
    : state.targetPlatform === 'ios'
      ? 'flutter build ipa'
      : 'flutter build apk  # Android\nflutter build ipa  # iOS (macOS + Xcode)';

  return [
    { name: 'pubspec.yaml', content: `name: ${flutterPubspecName()}\ndescription: App created with SketchLime.\npublish_to: none\nversion: 1.0.0+1\nenvironment:\n  sdk: '>=3.3.0 <4.0.0'\ndependencies:\n  flutter:\n    sdk: flutter\nflutter:\n  uses-material-design: true\n` },
    { name: 'lib/main.dart', content: generateDart() },
    { name: 'README.md', content: `# ${appLabel}\n\nأُنشئ هذا المشروع باستخدام SketchLime. المنصات المحددة: **${platformTitle}**.\n\n## تهيئة المشروع\n\nثبّت Flutter SDK، ثم نفّذ الأوامر التالية في PowerShell من مجلد المشروع:\n\n\`\`\`powershell\n${command}\nflutter pub get\nflutter run\n\`\`\`\n\n## فتح المشروع في Android Studio\n\nبعد إنشاء ملفات المنصة بالأمر أعلاه، ثبّت إضافتي Flutter وDart في Android Studio ثم افتح مجلد المشروع وانتظر Gradle Sync.\n\n## إنشاء ملفات التثبيت\n\n\`\`\`powershell\n${platformBuild}\n\`\`\`\n\nيتطلب بناء أو توقيع تطبيق iOS نظام macOS وXcode. يحتوي هذا الملف المضغوط على مصدر Flutter/Dart، ولا يحتوي على APK أو IPA جاهز.\n` }
  ];
}

function xmlEscape(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;'
  })[character]);
}

function javaString(value) {
  const escaped = Array.from(String(value), (character) => {
    const code = character.codePointAt(0);
    if (character === '\\') return '\\\\';
    if (character === '"') return '\\"';
    if (character === '\n') return '\\n';
    if (character === '\r') return '\\r';
    if (character === '\t') return '\\t';
    if (character === '\b') return '\\b';
    if (character === '\f') return '\\f';
    if (code < 32 || (code >= 127 && code <= 159)) return `\\${code.toString(8).padStart(3, '0')}`;
    return character;
  }).join('');
  return `"${escaped}"`;
}

function swiftString(value) {
  const escaped = Array.from(String(value), (character) => {
    const code = character.codePointAt(0);
    if (character === '\\') return '\\\\';
    if (character === '"') return '\\"';
    if (character === '\n') return '\\n';
    if (character === '\r') return '\\r';
    if (character === '\t') return '\\t';
    if (code === 0) return '\\0';
    if (code < 32 || (code >= 127 && code <= 159)) return `\\u{${code.toString(16)}}`;
    return character;
  }).join('');
  return `"${escaped}"`;
}

function javaIdentifier(component, index) {
  return `view_${index}_${component.id.replace(/[^A-Za-z0-9_]/g, '_')}`;
}

function swiftVariable(component) {
  const index = state.components.indexOf(component);
  return `value_${index}_${component.id.replace(/[^A-Za-z0-9_]/g, '_')}`;
}

function createAndroidProjectFiles() {
  const appLabel = state.appLabel.trim() || state.projectName.trim() || 'SketchLime App';
  const packageId = state.packageId;
  const packagePath = packageId.split('.').join('/');
  const appLabelXml = xmlEscape(appLabel);
  const lines = [
    `package ${packageId};`,
    '',
    'import android.app.Activity;',
    'import android.content.res.ColorStateList;',
    'import android.graphics.Color;',
    'import android.os.Bundle;',
    'import android.text.InputType;',
    'import android.util.TypedValue;',
    'import android.view.Gravity;',
    'import android.view.View;',
    'import android.view.ViewGroup;',
    'import android.widget.Button;',
    'import android.widget.EditText;',
    'import android.widget.LinearLayout;',
    'import android.widget.ScrollView;',
    'import android.widget.TextView;',
    'import android.widget.Toast;',
    'import java.util.HashMap;',
    'import java.util.Map;',
    '',
    'public class MainActivity extends Activity {',
    '    private final Map<String, TextView> textViews = new HashMap<>();',
    '    private final Map<String, EditText> inputViews = new HashMap<>();',
    '',
    '    @Override',
    '    protected void onCreate(Bundle savedInstanceState) {',
    '        super.onCreate(savedInstanceState);',
    '        float density = getResources().getDisplayMetrics().density;',
    '        LinearLayout content = new LinearLayout(this);',
    '        content.setOrientation(LinearLayout.VERTICAL);',
    '        content.setPadding(Math.round(20 * density), Math.round(24 * density), Math.round(20 * density), Math.round(24 * density));',
    '        content.setBackgroundColor(Color.WHITE);',
    '        ScrollView scrollView = new ScrollView(this);',
    '        scrollView.addView(content);',
    '        setContentView(scrollView);'
  ];

  if (!state.components.length) {
    lines.push(
      '        TextView emptyView = new TextView(this);',
      '        emptyView.setText("أضف مكوناً إلى مشروعك في SketchLime");',
      '        emptyView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);',
      '        addComponent(content, emptyView);'
    );
  }

  state.components.forEach((component, index) => {
    const variable = javaIdentifier(component, index);
    const key = javaString(component.id);
    if (component.type === 'text') {
      const color = colorLiteral(component.color, '#25352A');
      lines.push(
        `        TextView ${variable} = new TextView(this);`,
        `        ${variable}.setText(${javaString(component.text)});`,
        `        ${variable}.setTextSize(TypedValue.COMPLEX_UNIT_SP, ${component.textStyle === 'title' ? '24' : '16'});`,
        `        ${variable}.setGravity(Gravity.CENTER);`,
        `        ${variable}.setTextColor(Color.parseColor("${color}"));`,
        `        textViews.put(${key}, ${variable});`,
        `        addComponent(content, ${variable});`
      );
    } else if (component.type === 'input') {
      lines.push(
        `        EditText ${variable} = new EditText(this);`,
        `        ${variable}.setHint(${javaString(component.text)});`,
        `        ${variable}.setSingleLine(true);`,
        `        ${variable}.setInputType(InputType.TYPE_CLASS_TEXT);`,
        `        inputViews.put(${key}, ${variable});`,
        `        addComponent(content, ${variable});`
      );
    } else if (component.type === 'button') {
      const buttonColor = colorLiteral(component.color, state.themeColor);
      const foreground = textColorFor(buttonColor);
      lines.push(
        `        Button ${variable} = new Button(this);`,
        `        ${variable}.setText(${javaString(component.text)});`,
        `        ${variable}.setAllCaps(false);`,
        `        ${variable}.setTextColor(Color.parseColor("${foreground}"));`,
        `        ${variable}.setBackgroundTintList(ColorStateList.valueOf(Color.parseColor("${buttonColor}")));`,
        `        ${variable}.setOnClickListener(view -> {`
      );
      (component.actions || []).forEach((action, actionIndex) => {
        if (action.type === 'toast') {
          lines.push(`            Toast.makeText(MainActivity.this, ${javaString(action.message || '')}, Toast.LENGTH_SHORT).show();`);
        } else if (action.type === 'setText') {
          const target = state.components.find((item) => item.id === action.targetId && item.type === 'text');
          if (target) {
            lines.push(`            TextView targetText${actionIndex} = textViews.get(${javaString(target.id)});`);
            lines.push(`            if (targetText${actionIndex} != null) targetText${actionIndex}.setText(${javaString(action.text || '')});`);
          }
        } else if (action.type === 'showInput') {
          const target = state.components.find((item) => item.id === action.targetId && item.type === 'input');
          if (target) {
            lines.push(`            EditText sourceInput${actionIndex} = inputViews.get(${javaString(target.id)});`);
            lines.push(`            String inputValue${actionIndex} = sourceInput${actionIndex} == null ? "" : sourceInput${actionIndex}.getText().toString();`);
            lines.push(`            Toast.makeText(MainActivity.this, inputValue${actionIndex}, Toast.LENGTH_SHORT).show();`);
          }
        }
      });
      lines.push(
        '        });',
        `        addComponent(content, ${variable});`
      );
    }
  });

  lines.push(
    '    }',
    '',
    '    private void addComponent(LinearLayout content, View view) {',
    '        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(',
    '                ViewGroup.LayoutParams.MATCH_PARENT,',
    '                ViewGroup.LayoutParams.WRAP_CONTENT);',
    '        params.bottomMargin = Math.round(14 * getResources().getDisplayMetrics().density);',
    '        content.addView(view, params);',
    '    }',
    '}'
  );

  const gradleProjectName = state.projectName.trim().replace(/[^A-Za-z0-9_-]+/g, '-') || 'SketchLimeApp';
  return [
    { name: 'settings.gradle', content: `pluginManagement {\n    repositories {\n        google()\n        mavenCentral()\n        gradlePluginPortal()\n    }\n}\n\ndependencyResolutionManagement {\n    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)\n    repositories {\n        google()\n        mavenCentral()\n    }\n}\n\nrootProject.name = '${gradleProjectName}'\ninclude ':app'\n` },
    { name: 'build.gradle', content: `plugins {\n    id 'com.android.application' version '8.7.3' apply false\n}\n` },
    { name: 'gradle.properties', content: 'org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8\nandroid.useAndroidX=true\n' },
    { name: 'gradle/wrapper/gradle-wrapper.properties', content: 'distributionBase=GRADLE_USER_HOME\ndistributionPath=wrapper/dists\ndistributionUrl=https\\://services.gradle.org/distributions/gradle-8.9-bin.zip\nzipStoreBase=GRADLE_USER_HOME\nzipStorePath=wrapper/dists\n' },
    { name: 'app/build.gradle', content: `plugins {\n    id 'com.android.application'\n}\n\nandroid {\n    namespace '${packageId}'\n    compileSdk 35\n\n    compileOptions {\n        sourceCompatibility JavaVersion.VERSION_1_8\n        targetCompatibility JavaVersion.VERSION_1_8\n    }\n\n    defaultConfig {\n        applicationId '${packageId}'\n        minSdk 23\n        targetSdk 35\n        versionCode 1\n        versionName '1.0'\n    }\n}\n` },
    { name: 'app/src/main/AndroidManifest.xml', content: `<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application\n        android:allowBackup="true"\n        android:label="${appLabelXml}"\n        android:supportsRtl="true"\n        android:theme="@android:style/Theme.Material.Light.NoActionBar">\n        <activity\n            android:name=".MainActivity"\n            android:exported="true">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>\n        </activity>\n    </application>\n</manifest>\n` },
    { name: `app/src/main/java/${packagePath}/MainActivity.java`, content: lines.join('\n') },
    { name: 'README.md', content: `# ${appLabel} — Android Studio / Java\n\nمشروع Android أصلي بلغة Java أُنشئ من SketchLime، ويحتوي على مكونات الشاشة وبلوكات الأحداث الموجودة وقت التصدير.\n\n## الفتح والبناء\n\n1. فك ضغط الملف وافتح مجلد المشروع في Android Studio (نسخة حديثة مع JDK 17).\n2. انتظر Gradle Sync ثم شغّل التطبيق على محاكي أو جهاز Android.\n3. لإنشاء APK اختر **Build > Build APK(s)** من Android Studio.\n\nهذا ZIP يحتوي على مصدر Java وملفات Gradle؛ لا يحتوي على APK جاهز. يلزم Android Studio/SDK واتصال لتنزيل إضافات Gradle أول مرة.\n` }
  ];
}

function createSwiftProjectFiles() {
  const appLabel = state.appLabel.trim() || state.projectName.trim() || 'SketchLime App';
  const projectBase = state.projectName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '') || 'app';
  const projectName = `SketchLime${projectBase.charAt(0).toUpperCase()}${projectBase.slice(1)}`;
  const bundleId = state.packageId;
  const lines = [
    'import SwiftUI',
    '',
    `@main`,
    `struct ${projectName}: App {`,
    '    var body: some Scene {',
    '        WindowGroup {',
    '            ContentView()',
    '        }',
    '    }',
    '}',
    '',
    'struct ContentView: View {'
  ];

  state.components.forEach((component) => {
    const variable = swiftVariable(component);
    if (component.type === 'text') lines.push(`    @State private var ${variable} = ${swiftString(component.text)}`);
    if (component.type === 'input') lines.push(`    @State private var ${variable} = ""`);
  });

  lines.push(
    '    @State private var showingMessage = false',
    '    @State private var message = ""',
    '',
    '    var body: some View {',
    '        NavigationStack {',
    '            ScrollView {',
    '                VStack(alignment: .leading, spacing: 16) {'
  );

  if (!state.components.length) lines.push('                    Text("أضف مكوناً إلى مشروعك في SketchLime")');
  state.components.forEach((component) => {
    if (component.type === 'text') {
      const font = component.textStyle === 'title' ? '.title2' : '.body';
      lines.push(`                    Text(${swiftVariable(component)})`);
      lines.push(`                        .font(${font})`);
      lines.push(`                        .foregroundStyle(Color(hex: 0xFF${colorLiteral(component.color, '#25352A').slice(1)}))`);
      lines.push('                        .frame(maxWidth: .infinity, alignment: .center)');
    } else if (component.type === 'input') {
      lines.push(`                    TextField(${swiftString(component.text)}, text: $${swiftVariable(component)})`);
      lines.push('                        .textFieldStyle(.roundedBorder)');
    } else if (component.type === 'button') {
      const buttonColor = colorLiteral(component.color, state.themeColor);
      lines.push(`                    Button(${swiftString(component.text)}) {`);
      (component.actions || []).forEach((action) => {
        if (action.type === 'toast') {
          lines.push(`                        message = ${swiftString(action.message || '')}`);
          lines.push('                        showingMessage = true');
        } else if (action.type === 'setText') {
          const target = state.components.find((item) => item.id === action.targetId && item.type === 'text');
          if (target) lines.push(`                        ${swiftVariable(target)} = ${swiftString(action.text || '')}`);
        } else if (action.type === 'showInput') {
          const target = state.components.find((item) => item.id === action.targetId && item.type === 'input');
          if (target) {
            lines.push(`                        message = ${swiftVariable(target)}`);
            lines.push('                        showingMessage = true');
          }
        }
      });
      lines.push(
        '                    }',
        '                    .buttonStyle(.borderedProminent)',
        `                    .tint(Color(hex: 0xFF${buttonColor.slice(1)}))`,
        '                    .frame(maxWidth: .infinity)'
      );
    }
  });

  lines.push(
    '                }',
    '                .padding()',
    '            }',
    `            .navigationTitle(${swiftString(appLabel)})`,
    '        }',
    `        .tint(Color(hex: 0xFF${colorLiteral(state.themeColor, '#00E676').slice(1)}))`,
    `        .alert(${swiftString(appLabel)}, isPresented: $showingMessage) {`,
    '            Button("OK", role: .cancel) { }',
    '        } message: {',
    '            Text(message)',
    '        }',
    '    }',
    '}',
    '',
    'extension Color {',
    '    init(hex: UInt32) {',
    '        self.init(',
    '            .sRGB,',
    '            red: Double((hex >> 16) & 0xFF) / 255,',
    '            green: Double((hex >> 8) & 0xFF) / 255,',
    '            blue: Double(hex & 0xFF) / 255,',
    '            opacity: 1',
    '        )',
    '    }',
    '}'
  );

  const appFileId = 101;
  const infoFileId = 102;
  const productFileId = 103;
  const buildFileId = 104;
  const rootGroupId = 105;
  const sourceGroupId = 106;
  const productGroupId = 107;
  const projectId = 108;
  const targetId = 109;
  const sourcesPhaseId = 110;
  const frameworksPhaseId = 111;
  const resourcesPhaseId = 112;
  const projectDebugId = 113;
  const projectReleaseId = 114;
  const targetDebugId = 115;
  const targetReleaseId = 116;
  const projectConfigListId = 117;
  const targetConfigListId = 118;
  const pbxId = (value) => `A${value.toString(16).toUpperCase().padStart(23, '0')}`;
  const pbxproj = `// !$*UTF8*$!
{
    archiveVersion = 1;
    classes = {};
    objectVersion = 56;
    objects = {
        ${pbxId(appFileId)} = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = ${projectName}.swift; sourceTree = "<group>"; };
        ${pbxId(infoFileId)} = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; };
        ${pbxId(productFileId)} = {isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = ${projectName}.app; sourceTree = BUILT_PRODUCTS_DIR; };
        ${pbxId(buildFileId)} = {isa = PBXBuildFile; fileRef = ${pbxId(appFileId)}; };
        ${pbxId(rootGroupId)} = {isa = PBXGroup; children = (${pbxId(sourceGroupId)}, ${pbxId(productGroupId)},); sourceTree = "<group>"; };
        ${pbxId(sourceGroupId)} = {isa = PBXGroup; children = (${pbxId(appFileId)}, ${pbxId(infoFileId)},); path = SketchLime; sourceTree = "<group>"; };
        ${pbxId(productGroupId)} = {isa = PBXGroup; children = (${pbxId(productFileId)},); name = Products; sourceTree = "<group>"; };
        ${pbxId(projectId)} = {
            isa = PBXProject;
            attributes = { LastUpgradeCheck = 1600; TargetAttributes = { ${pbxId(targetId)} = { CreatedOnToolsVersion = 16.0; }; }; };
            buildConfigurationList = ${pbxId(projectConfigListId)};
            compatibilityVersion = "Xcode 14.0";
            developmentRegion = en;
            hasScannedForEncodings = 0;
            knownRegions = (en, Base,);
            mainGroup = ${pbxId(rootGroupId)};
            productRefGroup = ${pbxId(productGroupId)};
            projectDirPath = "";
            projectRoot = "";
            targets = (${pbxId(targetId)},);
        };
        ${pbxId(targetId)} = {
            isa = PBXNativeTarget;
            buildConfigurationList = ${pbxId(targetConfigListId)};
            buildPhases = (${pbxId(sourcesPhaseId)}, ${pbxId(frameworksPhaseId)}, ${pbxId(resourcesPhaseId)},);
            buildRules = ();
            dependencies = ();
            name = ${projectName};
            productName = ${projectName};
            productReference = ${pbxId(productFileId)};
            productType = "com.apple.product-type.application";
        };
        ${pbxId(sourcesPhaseId)} = {isa = PBXSourcesBuildPhase; buildActionMask = 2147483647; files = (${pbxId(buildFileId)},); runOnlyForDeploymentPostprocessing = 0; };
        ${pbxId(frameworksPhaseId)} = {isa = PBXFrameworksBuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; };
        ${pbxId(resourcesPhaseId)} = {isa = PBXResourcesBuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; };
        ${pbxId(projectDebugId)} = {isa = XCBuildConfiguration; buildSettings = {ALWAYS_SEARCH_USER_PATHS = NO; CLANG_ENABLE_MODULES = YES; IPHONEOS_DEPLOYMENT_TARGET = 16.0; SDKROOT = iphoneos; SWIFT_VERSION = 5.0; }; name = Debug; };
        ${pbxId(projectReleaseId)} = {isa = XCBuildConfiguration; buildSettings = {ALWAYS_SEARCH_USER_PATHS = NO; CLANG_ENABLE_MODULES = YES; IPHONEOS_DEPLOYMENT_TARGET = 16.0; SDKROOT = iphoneos; SWIFT_VERSION = 5.0; }; name = Release; };
        ${pbxId(targetDebugId)} = {isa = XCBuildConfiguration; buildSettings = {CODE_SIGN_STYLE = Automatic; GENERATE_INFOPLIST_FILE = NO; INFOPLIST_FILE = SketchLime/Info.plist; IPHONEOS_DEPLOYMENT_TARGET = 16.0; PRODUCT_BUNDLE_IDENTIFIER = ${bundleId}; PRODUCT_NAME = "$(TARGET_NAME)"; SWIFT_VERSION = 5.0; TARGETED_DEVICE_FAMILY = "1,2"; }; name = Debug; };
        ${pbxId(targetReleaseId)} = {isa = XCBuildConfiguration; buildSettings = {CODE_SIGN_STYLE = Automatic; GENERATE_INFOPLIST_FILE = NO; INFOPLIST_FILE = SketchLime/Info.plist; IPHONEOS_DEPLOYMENT_TARGET = 16.0; PRODUCT_BUNDLE_IDENTIFIER = ${bundleId}; PRODUCT_NAME = "$(TARGET_NAME)"; SWIFT_VERSION = 5.0; TARGETED_DEVICE_FAMILY = "1,2"; }; name = Release; };
        ${pbxId(projectConfigListId)} = {isa = XCConfigurationList; buildConfigurations = (${pbxId(projectDebugId)}, ${pbxId(projectReleaseId)},); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; };
        ${pbxId(targetConfigListId)} = {isa = XCConfigurationList; buildConfigurations = (${pbxId(targetDebugId)}, ${pbxId(targetReleaseId)},); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; };
    };
    rootObject = ${pbxId(projectId)};
}
`;
  const plist = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n    <key>CFBundleDisplayName</key>\n    <string>${xmlEscape(appLabel)}</string>\n    <key>CFBundleExecutable</key>\n    <string>$(EXECUTABLE_NAME)</string>\n    <key>CFBundleIdentifier</key>\n    <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>\n    <key>CFBundleInfoDictionaryVersion</key>\n    <string>6.0</string>\n    <key>CFBundleName</key>\n    <string>$(PRODUCT_NAME)</string>\n    <key>CFBundlePackageType</key>\n    <string>APPL</string>\n    <key>CFBundleShortVersionString</key>\n    <string>1.0</string>\n    <key>CFBundleVersion</key>\n    <string>1</string>\n    <key>LSRequiresIPhoneOS</key>\n    <true/>\n    <key>UILaunchScreen</key>\n    <dict/>\n    <key>UISupportedInterfaceOrientations</key>\n    <array>\n        <string>UIInterfaceOrientationPortrait</string>\n    </array>\n</dict>\n</plist>\n`;
  return [
    { name: `${projectName}.xcodeproj/project.pbxproj`, content: pbxproj },
    { name: 'SketchLime/Info.plist', content: plist },
    { name: `SketchLime/${projectName}.swift`, content: lines.join('\n') },
    { name: 'README.md', content: `# ${appLabel} — iPhone / SwiftUI\n\nمشروع iPhone أصلي أُنشئ من SketchLime بلغة Swift باستخدام إطار SwiftUI، ويحوّل عناصر الشاشة وبلوكات الأحداث إلى واجهة iOS.\n\n## الفتح والبناء\n\n1. فك ضغط الملف على جهاز Mac وثبّت Xcode.\n2. افتح \`${projectName}.xcodeproj\` في Xcode، واختر محاكي iPhone ثم Run.\n3. لتثبيت التطبيق على جهاز حقيقي أو إنشاء IPA، اختر فريق التوقيع من إعدادات Target في Xcode.\n\nيتطلب بناء iOS نظام macOS وXcode؛ هذا الملف يحتوي على مصدر Swift ومشروع Xcode وليس IPA جاهزاً.\n` }
  ];
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZip(files) {
  const encoder = new TextEncoder();
  const localChunks = [];
  const centralChunks = [];
  let localOffset = 0;

  files.forEach((file) => {
    const name = encoder.encode(file.name);
    const data = encoder.encode(file.content);
    const checksum = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, name.length, true);
    local.set(name, 30);
    localChunks.push(local, data);

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint32(42, localOffset, true);
    central.set(name, 46);
    centralChunks.push(central);
    localOffset += local.length + data.length;
  });

  const centralSize = centralChunks.reduce((total, chunk) => total + chunk.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, localOffset, true);
  const chunks = [...localChunks, ...centralChunks, end];
  const size = chunks.reduce((total, chunk) => total + chunk.length, 0);
  const output = new Uint8Array(size);
  let offset = 0;
  chunks.forEach((chunk) => {
    output.set(chunk, offset);
    offset += chunk.length;
  });
  return output;
}

function exportProject(format = 'flutter') {
  if (!safePackageId(state.packageId)) {
    showToast('معرّف الحزمة غير صالح. استخدم صيغة مثل com.example.myapp.');
    showComponentProperties = false;
    renderInspector();
    $('#package-id').focus();
    return;
  }
  const files = format === 'android-studio'
    ? createAndroidProjectFiles()
    : format === 'swift'
      ? createSwiftProjectFiles()
      : createProjectFiles();
  const zip = createZip(files);
  const blob = new Blob([zip], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const fileStem = state.projectName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sketchlime-project';
  anchor.href = url;
  anchor.download = `${fileStem}-${format === 'android-studio' ? 'android-studio-java' : format === 'swift' ? 'ios-swiftui' : 'flutter-dart'}.zip`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  const message = format === 'android-studio'
    ? 'تم تنزيل مشروع Android Studio بلغة Java. افتحه في Android Studio ثم شغّل Gradle Sync.'
    : format === 'swift'
      ? 'تم تنزيل مشروع iPhone بلغة Swift/SwiftUI. افتحه في Xcode على macOS لبنائه.'
      : 'تم تنزيل مشروع Flutter/Dart. افتحه في Android Studio بعد تثبيت Flutter SDK.';
  showToast(message);
}

document.querySelectorAll('.view-tab').forEach((tab) => {
  tab.addEventListener('click', () => setView(tab.dataset.view));
});

document.querySelectorAll('.ui-block').forEach((block) => {
  block.addEventListener('click', () => addComponent(block.dataset.componentType));
  block.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData('application/x-sketchlime-component', block.dataset.componentType);
    event.dataTransfer.effectAllowed = 'copy';
  });
});

document.querySelectorAll('.logic-block').forEach((block) => {
  block.addEventListener('click', () => addAction(block.dataset.actionType));
  block.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData('application/x-sketchlime-action', block.dataset.actionType);
    event.dataTransfer.effectAllowed = 'copy';
  });
});

phoneContent.addEventListener('click', (event) => {
  if (event.target === phoneContent) {
    showComponentProperties = false;
    renderInspector();
  }
});
phoneContent.addEventListener('dragover', (event) => {
  if (event.dataTransfer.types.includes('application/x-sketchlime-component')) {
    event.preventDefault();
    phoneContent.classList.add('drop-active');
  }
});
phoneContent.addEventListener('dragleave', (event) => {
  if (!phoneContent.contains(event.relatedTarget)) phoneContent.classList.remove('drop-active');
});
phoneContent.addEventListener('drop', (event) => {
  const type = event.dataTransfer.getData('application/x-sketchlime-component');
  if (!type) return;
  event.preventDefault();
  phoneContent.classList.remove('drop-active');
  addComponent(type);
});

actionList.addEventListener('dragover', (event) => {
  if (event.dataTransfer.types.includes('application/x-sketchlime-action') || event.dataTransfer.types.includes('application/x-sketchlime-existing-action')) {
    event.preventDefault();
    actionList.classList.add('drag-active');
  }
});
actionList.addEventListener('dragleave', (event) => {
  if (!actionList.contains(event.relatedTarget)) actionList.classList.remove('drag-active');
});
actionList.addEventListener('drop', (event) => {
  event.preventDefault();
  actionList.classList.remove('drag-active');
  const type = event.dataTransfer.getData('application/x-sketchlime-action');
  if (type) {
    addAction(type);
    return;
  }
  const movedId = event.dataTransfer.getData('application/x-sketchlime-existing-action');
  const button = getEventTarget();
  if (!movedId || !button || !button.actions) return;
  const movedIndex = button.actions.findIndex((action) => action.id === movedId);
  if (movedIndex < 0 || movedIndex === button.actions.length - 1) return;
  const [action] = button.actions.splice(movedIndex, 1);
  button.actions.push(action);
  render();
  scheduleSave();
});

$('#event-target').addEventListener('change', (event) => {
  state.eventTargetId = event.target.value;
  state.selectedComponentId = event.target.value;
  showComponentProperties = true;
  render();
  scheduleSave();
});

$('#component-text').addEventListener('input', (event) => {
  const selected = getSelectedComponent();
  if (!selected) return;
  selected.text = event.target.value;
  renderPhone();
  renderEventTarget();
  renderActions();
  scheduleSave();
});

$('#component-color').addEventListener('input', (event) => {
  const selected = getSelectedComponent();
  if (!selected) return;
  selected.color = event.target.value;
  $('#component-color-value').textContent = event.target.value.toUpperCase();
  renderPhone();
  scheduleSave();
});

$('#component-text-style').addEventListener('change', (event) => {
  const selected = getSelectedComponent();
  if (!selected || selected.type !== 'text') return;
  selected.textStyle = event.target.value;
  renderPhone();
  scheduleSave();
});

$('#project-name').addEventListener('input', (event) => {
  state.projectName = event.target.value;
  if (!state.appLabel || state.appLabel === 'تطبيقي الأول') state.appLabel = event.target.value;
  $('#app-label').value = state.appLabel;
  $('#preview-app-name').textContent = state.appLabel || state.projectName;
  scheduleSave();
});

$('#app-label').addEventListener('input', (event) => {
  state.appLabel = event.target.value;
  $('#preview-app-name').textContent = state.appLabel || state.projectName;
  scheduleSave();
});

$('#package-id').addEventListener('input', (event) => {
  state.packageId = event.target.value.trim();
  $('#project-package').textContent = state.packageId;
  scheduleSave();
});

$('#target-platform').addEventListener('change', (event) => {
  state.targetPlatform = event.target.value;
  $('#preview-platform').textContent = platformLabel(state.targetPlatform);
  scheduleSave();
});

function updateThemeControls() {
  const isLight = editorTheme === 'light';
  document.querySelectorAll('[data-theme-icon]').forEach((icon) => {
    icon.textContent = isLight ? '☾' : '☀';
  });
  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.setAttribute('aria-label', isLight ? 'التبديل إلى الوضع الداكن' : 'التبديل إلى الوضع الفاتح');
  });
}

document.querySelectorAll('[data-theme-toggle]').forEach((button) => button.addEventListener('click', () => {
  editorTheme = editorTheme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = editorTheme;
  updateThemeControls();
  try {
    localStorage.setItem(themeStorageKey, editorTheme);
  } catch (error) {
    showToast(`تعذر حفظ إعداد المظهر: ${error.message}`);
  }
}));

$('#theme-color').addEventListener('input', (event) => {
  const previousColor = state.themeColor.toLowerCase();
  state.themeColor = event.target.value;
  state.components.forEach((component) => {
    if (component.type === 'button' && (component.color || previousColor).toLowerCase() === previousColor) {
      component.color = state.themeColor;
    }
  });
  renderPhone();
  $('#theme-color-value').textContent = event.target.value.toUpperCase();
  scheduleSave();
});

$('#delete-component').addEventListener('click', () => {
  const selected = getSelectedComponent();
  if (!selected) return;
  state.components = state.components.filter((component) => component.id !== selected.id);
  if (state.eventTargetId === selected.id) {
    state.eventTargetId = state.components.find((component) => component.type === 'button')?.id || '';
  }
  state.selectedComponentId = '';
  showComponentProperties = false;
  render();
  scheduleSave();
});

$('#show-project-settings').addEventListener('click', () => {
  showComponentProperties = false;
  renderInspector();
});

$('#save-button').addEventListener('click', () => {
  if (saveProject()) showToast('تم حفظ المشروع على هذا الجهاز.');
});
$('#run-preview').addEventListener('click', () => {
  setView('design-view');
  showToast('المعاينة الحية جاهزة؛ انقر زر التطبيق لتجربة أحداثه.');
});
$('#export-button').addEventListener('click', () => $('#export-dialog').showModal());
$('#close-export-dialog').addEventListener('click', () => $('#export-dialog').close());
document.querySelectorAll('[data-export-format]').forEach((button) => {
  button.addEventListener('click', () => {
    $('#export-dialog').close();
    exportProject(button.dataset.exportFormat);
  });
});
$('#open-component-picker').addEventListener('click', () => $('#component-dialog').showModal());
$('#close-component-picker').addEventListener('click', () => $('#component-dialog').close());
document.querySelectorAll('.dialog-widget').forEach((button) => {
  button.addEventListener('click', () => {
    addComponent(button.dataset.componentType);
    $('#component-dialog').close();
    setView('design-view');
  });
});
$('#zoom-out').addEventListener('click', () => {
  state.zoom = Math.max(0.75, Math.round((state.zoom - 0.1) * 100) / 100);
  render();
});
$('#zoom-in').addEventListener('click', () => {
  state.zoom = Math.min(1.15, Math.round((state.zoom + 0.1) * 100) / 100);
  render();
});
document.querySelectorAll('[data-open-logic]').forEach((button) => {
  button.addEventListener('click', () => {
    setPalette('logic');
    setView('logic-view');
  });
});

window.SketchLime = {
  createProjectFiles,
  createZip,
  createProjectState: (name) => {
    const project = clone(DEFAULT_STATE);
    project.projectName = name;
    project.appLabel = name;
    return project;
  },
  clearSavedProject: () => {
    window.clearTimeout(saveTimer);
    try {
      localStorage.removeItem(STORAGE_KEY);
      Object.assign(state, clone(DEFAULT_STATE));
      render();
      $('#save-state').innerHTML = '<i></i> غير محفوظ';
      return true;
    } catch (error) {
      showToast(`تعذر حذف المشروع المحفوظ: ${error.message}`);
      return false;
    }
  },
  hasSavedProjectOnLoad: hadSavedProjectOnLoad,
  getState: () => clone(state),
  saveProject,
  showToast,
  restoreProject: (project) => {
    const invalidProject = (message) => {
      const error = new Error(message);
      error.name = 'SketchLimeProjectError';
      return error;
    };
    if (!project || typeof project !== 'object' || Array.isArray(project) || !Array.isArray(project.components) || project.components.length > 500) {
      throw invalidProject('بيانات المشروع السحابي غير صالحة.');
    }

    const componentIds = new Set();
    const components = project.components.map((component) => {
      if (!component || typeof component !== 'object' || typeof component.id !== 'string' || !component.id || component.id.length > 128 ||
          componentIds.has(component.id) || !['text', 'button', 'input'].includes(component.type) ||
          typeof component.text !== 'string' || component.text.length > 5000) {
        throw invalidProject('تحتوي النسخة السحابية على مكوّن غير صالح.');
      }
      componentIds.add(component.id);

      const restored = {
        id: component.id,
        type: component.type,
        text: component.text
      };
      if (typeof component.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(component.color)) restored.color = component.color;
      if (component.type === 'text') restored.textStyle = component.textStyle === 'title' ? 'title' : 'body';
      if (component.type === 'input') restored.value = typeof component.value === 'string' ? component.value.slice(0, 5000) : '';
      if (component.type === 'button') {
        const actions = component.actions || [];
        if (!Array.isArray(actions) || actions.length > 100) throw invalidProject('تحتوي النسخة السحابية على أوامر غير صالحة.');
        restored.actions = actions.map((action) => {
          if (!action || typeof action !== 'object' || !['toast', 'setText', 'showInput'].includes(action.type)) {
            throw invalidProject('تحتوي النسخة السحابية على أمر غير صالح.');
          }
          return {
            id: typeof action.id === 'string' && action.id.length <= 128 ? action.id : makeId('action'),
            type: action.type,
            message: typeof action.message === 'string' ? action.message.slice(0, 5000) : '',
            text: typeof action.text === 'string' ? action.text.slice(0, 5000) : '',
            targetId: typeof action.targetId === 'string' ? action.targetId.slice(0, 128) : ''
          };
        });
      }
      return restored;
    });

    if (typeof project.projectName !== 'string' || typeof project.appLabel !== 'string' ||
        typeof project.packageId !== 'string' || typeof project.themeColor !== 'string') {
      throw invalidProject('بيانات إعدادات المشروع السحابي غير مكتملة.');
    }
    const restored = {
      ...clone(DEFAULT_STATE),
      projectName: project.projectName.slice(0, 40),
      appLabel: project.appLabel.slice(0, 40),
      packageId: project.packageId.slice(0, 200),
      targetPlatform: ['android', 'ios', 'both'].includes(project.targetPlatform) ? project.targetPlatform : 'both',
      themeColor: /^#[0-9a-fA-F]{6}$/.test(project.themeColor) ? project.themeColor : DEFAULT_STATE.themeColor,
      components,
      selectedComponentId: typeof project.selectedComponentId === 'string' && componentIds.has(project.selectedComponentId) ? project.selectedComponentId : '',
      eventTargetId: typeof project.eventTargetId === 'string' && components.some((component) => component.id === project.eventTargetId && component.type === 'button')
        ? project.eventTargetId
        : components.find((component) => component.type === 'button')?.id || '',
      zoom: Number.isFinite(project.zoom) && project.zoom >= 0.75 && project.zoom <= 1.15 ? project.zoom : 1
    };
    const previous = clone(state);
    Object.assign(state, restored);
    showComponentProperties = false;
    render();
    if (!saveProject()) {
      Object.assign(state, previous);
      render();
      throw invalidProject('تعذر حفظ النسخة المستعادة على هذا الجهاز.');
    }
    return true;
  }
};

updateThemeControls();
render();
setView('design-view');
if (hadSavedProjectOnLoad) saveProject();
