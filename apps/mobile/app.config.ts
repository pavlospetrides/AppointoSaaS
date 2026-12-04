import type {ConfigContext,ExpoConfig} from 'expo/config';
export default ({config}:ConfigContext):ExpoConfig=>{
 const projectId=process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
 if(projectId&&!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(projectId))throw Error('Invalid Expo project ID');
 return {...config,name:config.name??'Rantelio',slug:config.slug??'rantelio',extra:{...config.extra,...(projectId?{eas:{projectId}}:{})}};
};
