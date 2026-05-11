import React from 'react';
import * as ReactNative from 'react-native';

declare module 'react-native' {
  // Augment the existing interfaces instead of potentially shadowing them
  interface ViewProps {
    ref?: React.Ref<ReactNative.View>;
  }
  interface ScrollViewProps {
    ref?: React.Ref<ReactNative.ScrollView>;
  }
  interface TextProps {
    ref?: React.Ref<ReactNative.Text>;
  }
}
