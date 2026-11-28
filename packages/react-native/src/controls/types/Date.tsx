import { styled, useTheme } from '@storybook/react-native-theming';
import { useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { DateTimePickerModal, type PickerMode } from '../components/DateTimePickerModal';
import { getDateTimePicker, type DateTimePickerModule } from '../optionalNativeModules';
import { inputStyle } from './common';
import { formatDateLabel, formatDateTimeLocal, formatTimeInput, toValidDate } from './dateUtils';

export interface DateProps {
  arg: {
    name: string;
    value: Date;
  };
  onChange: (value: Date) => void;
}

const Touchable = styled.TouchableOpacity(({ theme }) => ({
  ...inputStyle({ theme }),
}));

const Label = styled.Text(({ theme }) => ({
  fontSize: theme.typography.size.s1,
  color: theme.input.color,
}));

type ControlProps = { name: string; date: Date; onChange: (value: Date) => void };

/**
 * Date and time buttons that open a picker. With `@react-native-community/datetimepicker` installed
 * and linked that's the native dialog on Android and the native spinner in a sheet on iOS;
 * otherwise it's a JavaScript wheel picker in the same sheet.
 */
const DateTimeButtons = ({
  name,
  date,
  onChange,
  picker,
}: ControlProps & { picker: DateTimePickerModule | null }) => {
  // The mode is kept after the sheet closes so it doesn't switch pickers while fading out.
  const [mode, setMode] = useState<PickerMode>('date');
  const [visible, setVisible] = useState(false);
  const androidDialogOpen = useRef(false);

  const dateLabel = formatDateLabel(date);
  const timeLabel = formatTimeInput(date);

  const open = (nextMode: PickerMode) => {
    if (picker && Platform.OS === 'android') {
      // A second tap while the dialog is opening would otherwise stack a second dialog.
      if (androidDialogOpen.current) return;
      androidDialogOpen.current = true;

      picker.DateTimePickerAndroid.open({
        value: date,
        mode: nextMode,
        is24Hour: true,
        onChange: (event, picked) => {
          androidDialogOpen.current = false;
          // 'dismissed' (cancel or back) leaves the arg alone.
          if (event.type === 'set' && picked) onChange(picked);
        },
        onError: () => {
          androidDialogOpen.current = false;
        },
      });
      return;
    }

    setMode(nextMode);
    setVisible(true);
  };

  return (
    <View testID={name}>
      <View style={styles.row}>
        <Touchable
          testID={`${name}-date`}
          accessibilityRole="button"
          accessibilityLabel={`${name} date, ${dateLabel}`}
          accessibilityHint="Opens a date picker"
          onPress={() => open('date')}
        >
          <Label>{dateLabel}</Label>
        </Touchable>
        <Touchable
          testID={`${name}-time`}
          accessibilityRole="button"
          accessibilityLabel={`${name} time, ${timeLabel}`}
          accessibilityHint="Opens a time picker"
          style={styles.timeField}
          onPress={() => open('time')}
        >
          <Label>{timeLabel}</Label>
        </Touchable>
      </View>

      {!(picker && Platform.OS === 'android') && (
        <DateTimePickerModal
          Picker={picker?.default ?? null}
          date={date}
          mode={mode}
          visible={visible}
          onConfirm={(picked) => {
            setVisible(false);
            onChange(picked);
          }}
          onCancel={() => setVisible(false)}
        />
      )}
    </View>
  );
};

const DateType = ({ onChange, arg: { name, value } }: DateProps) => {
  const theme = useTheme();

  const date = useMemo(() => toValidDate(value), [value]);

  if (Platform.OS === 'web') {
    return (
      <View testID={name}>
        <input
          type="datetime-local"
          defaultValue={formatDateTimeLocal(date)}
          onChange={(e) => {
            const target = e.currentTarget as EventTarget & { value: string };
            const newDate = new Date(target.value);
            onChange(newDate);
          }}
          // @ts-ignore
          style={inputStyle({ theme })}
        />
      </View>
    );
  }

  return (
    <DateTimeButtons name={name} date={date} onChange={onChange} picker={getDateTimePicker()} />
  );
};

const styles = StyleSheet.create({
  timeField: {
    marginLeft: 5,
  },
  row: { flexDirection: 'row' },
});

DateType.serialize = (value) => String(value);

DateType.deserialize = (value) => parseFloat(value);

export default DateType;
